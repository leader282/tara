-- "Until I stop" stays on until someone stops it. One hour and two hours still end on their own.
-- A null ends_at means there is no automatic end.

alter table public.location_shares
  alter column ends_at drop not null;

alter table public.location_shares
  drop constraint location_shares_window_check;

-- The first version stored "until I stop" as a five-hour window. Those shares stay on.
update public.location_shares
set ends_at = null
where ends_at > started_at + interval '2 hours';

alter table public.location_shares
  add constraint location_shares_window_check
  check (
    ends_at is null
    or (ends_at > started_at and ends_at <= started_at + interval '2 hours')
  );

drop policy location_shares_select_live_members on public.location_shares;
drop policy location_places_select_live_members on public.location_places;

create policy location_shares_select_live_members
on public.location_shares
for select
to authenticated
using (
  (ends_at is null or ends_at > now())
  and private.is_active_couple_member(couple_id)
);

create policy location_places_select_live_members
on public.location_places
for select
to authenticated
using (
  private.is_active_couple_member(couple_id)
  and exists (
    select 1
    from public.location_shares ls
    where ls.id = share_id
      and (ls.ends_at is null or ls.ends_at > now())
  )
);

create or replace function private.purge_expired_location_shares()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.location_shares ls
  where ls.ends_at is not null
    and ls.ends_at <= now();
$$;

revoke all on function private.purge_expired_location_shares() from public;

-- Null duration means "until I stop". 60 and 120 still end on their own.
create or replace function public.start_location_share(
  p_duration_minutes integer
)
returns table (
  share_id uuid,
  ends_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_couple_id uuid;
  v_partner_user_id uuid;
  v_existing_id uuid;
  v_existing_ends timestamptz;
  v_started_at timestamptz := now();
  v_ends_at timestamptz;
  v_share_id uuid;
  v_deliver_at timestamptz;
begin
  if p_duration_minutes is null then
    v_ends_at := null;
  elsif p_duration_minutes in (60, 120) then
    v_ends_at := v_started_at + make_interval(mins => p_duration_minutes);
  else
    raise exception 'Choose 1 hour, 2 hours, or until you stop'
      using errcode = '22023';
  end if;

  select pair.couple_id, pair.partner_user_id
  into v_couple_id, v_partner_user_id
  from private.require_location_pair(v_user_id) as pair;

  perform private.purge_expired_location_shares();

  select ls.id, ls.ends_at
  into v_existing_id, v_existing_ends
  from public.location_shares ls
  where ls.user_id = v_user_id
  for update;

  if found and (v_existing_ends is null or v_existing_ends > now()) then
    return query select v_existing_id, v_existing_ends;
    return;
  end if;

  if found then
    delete from public.location_shares ls
    where ls.id = v_existing_id;
  end if;

  begin
    insert into public.location_shares (couple_id, user_id, started_at, ends_at)
    values (v_couple_id, v_user_id, v_started_at, v_ends_at)
    returning id into v_share_id;
  exception
    when unique_violation then
      select ls.id, ls.ends_at
      into v_existing_id, v_existing_ends
      from public.location_shares ls
      where ls.user_id = v_user_id
        and (ls.ends_at is null or ls.ends_at > now());

      if v_existing_id is null then
        raise;
      end if;

      return query select v_existing_id, v_existing_ends;
      return;
  end;

  if private.user_allows_notification(v_partner_user_id, 'location_share') then
    v_deliver_at := private.next_allowed_notification_at(v_partner_user_id, now());

    -- A late invitation must not arrive after a timed share has already ended.
    -- A share with no end time can still be delivered after quiet hours.
    if v_deliver_at is not null and (v_ends_at is null or v_deliver_at < v_ends_at) then
      perform private.enqueue_notification(
        target_user_id => v_partner_user_id,
        target_couple_id => v_couple_id,
        notification_type => 'location_share',
        notification_title => format(
          '%s is sharing where they are',
          private.notification_display_name(v_user_id)
        ),
        notification_body => 'It''s the neighborhood, for a while. Open Tara to see.',
        notification_data => jsonb_build_object('type', 'location_share'),
        source_table => 'location_shares',
        source_id => v_share_id,
        dedupe_key => format('location_share:%s', v_share_id),
        requested_at => v_deliver_at
      );
    end if;
  end if;

  return query select v_share_id, v_ends_at;
end;
$$;
