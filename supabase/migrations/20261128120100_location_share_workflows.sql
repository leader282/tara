-- Writes for a where-you-are share. Coordinates are rounded to two decimals (about a kilometer)
-- before they are stored, a new place is kept only when the neighborhood actually changes and at
-- least ten minutes have passed, and stopping or running out of time deletes the share and its places.

create or replace function private.require_location_pair(
  target_user_id uuid
)
returns table (
  couple_id uuid,
  partner_user_id uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_couple_ids uuid[];
  v_partner_user_id uuid;
begin
  if target_user_id is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  select coalesce(array_agg(cm.couple_id), '{}'::uuid[])
  into v_couple_ids
  from public.couple_members cm
  join public.couples c
    on c.id = cm.couple_id
  where cm.user_id = target_user_id
    and cm.status = 'active'
    and c.status = 'active';

  if cardinality(v_couple_ids) = 0 then
    raise exception 'Active couple required'
      using errcode = '23514';
  end if;

  if cardinality(v_couple_ids) > 1 then
    raise exception 'Expected exactly one active couple'
      using errcode = '23514';
  end if;

  v_partner_user_id := private.game_partner_id(v_couple_ids[1], target_user_id);

  if v_partner_user_id is null then
    raise exception 'Both of you need to be here first'
      using errcode = '23514';
  end if;

  return query select v_couple_ids[1], v_partner_user_id;
end;
$$;

-- Drops a digit-bearing label (usually a street number) instead of storing an address.
create or replace function private.clean_place_label(p_label text)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_label text;
begin
  if p_label is null then
    return null;
  end if;

  v_label := regexp_replace(btrim(p_label), '\s+', ' ', 'g');

  if v_label = '' or char_length(v_label) > 40 or v_label ~ '[0-9]' then
    return null;
  end if;

  if v_label !~ '^[[:alpha:][:space:]''.\-]+$' then
    return null;
  end if;

  return v_label;
end;
$$;

create or replace function private.purge_expired_location_shares()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.location_shares ls
  where ls.ends_at <= now();
$$;

revoke all on function private.require_location_pair(uuid) from public;
revoke all on function private.clean_place_label(text) from public;
revoke all on function private.purge_expired_location_shares() from public;

-- Starts a share for 1 hour, 2 hours, or 5 hours ("until I stop", which still ends on its own).
-- If one is already running, returns it and does not send another invitation.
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
  if p_duration_minutes is null or p_duration_minutes not in (60, 120, 300) then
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

  if found and v_existing_ends > now() then
    return query select v_existing_id, v_existing_ends;
    return;
  end if;

  if found then
    delete from public.location_shares ls
    where ls.id = v_existing_id;
  end if;

  v_ends_at := v_started_at + make_interval(mins => p_duration_minutes);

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
        and ls.ends_at > now();

      if v_existing_id is null then
        raise;
      end if;

      return query select v_existing_id, v_existing_ends;
      return;
  end;

  if private.user_allows_notification(v_partner_user_id, 'location_share') then
    v_deliver_at := private.next_allowed_notification_at(v_partner_user_id, now());

    -- A late invitation ("they're sharing") must not arrive after the share has already ended.
    if v_deliver_at is not null and v_deliver_at < v_ends_at then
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

-- Either partner can end it. The share and its places are deleted, and an unsent invitation is dropped.
create or replace function public.stop_location_share(
  p_share_id uuid
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_share public.location_shares%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  perform private.purge_expired_location_shares();

  select *
  into v_share
  from public.location_shares ls
  where ls.id = p_share_id
  for update;

  if not found or not private.is_active_couple_member(v_share.couple_id, v_user_id) then
    raise exception 'That share could not be found'
      using errcode = 'P0002';
  end if;

  update public.notification_queue nq
  set status = 'skipped',
      skipped_at = now(),
      failure_code = 'source_cancelled',
      updated_at = now()
  where nq.source_table = 'location_shares'
    and nq.source_id = v_share.id
    and nq.status = 'pending';

  delete from public.location_shares ls
  where ls.id = v_share.id;

  return v_share.id;
end;
$$;

-- The person who is sharing reports a fix. Anyone else, including their partner, cannot.
-- Same neighborhood: keep the arrival time. A new neighborhood inside ten minutes: ignore it,
-- so a ride doesn't become a trail. At most six places, oldest dropped first.
create or replace function public.record_location_place(
  p_share_id uuid,
  p_latitude double precision,
  p_longitude double precision,
  p_place_label text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_share public.location_shares%rowtype;
  v_latitude numeric(6, 2);
  v_longitude numeric(6, 2);
  v_label text;
  v_latest public.location_places%rowtype;
  v_place_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  if p_latitude is null or p_longitude is null
    or p_latitude <> p_latitude or p_longitude <> p_longitude
    or abs(p_latitude) > 90 or abs(p_longitude) > 180
  then
    raise exception 'That place could not be saved'
      using errcode = '22023';
  end if;

  v_latitude := round(p_latitude::numeric, 2);
  v_longitude := round(p_longitude::numeric, 2);

  if abs(v_latitude) > 90 or abs(v_longitude) > 180 or (v_latitude = 0 and v_longitude = 0) then
    raise exception 'That place could not be saved'
      using errcode = '22023';
  end if;

  v_label := private.clean_place_label(p_place_label);

  select *
  into v_share
  from public.location_shares ls
  where ls.id = p_share_id
  for update;

  if not found or not private.is_active_couple_member(v_share.couple_id, v_user_id) then
    raise exception 'That share could not be found'
      using errcode = 'P0002';
  end if;

  if v_share.user_id <> v_user_id then
    raise exception 'Only you can update where you are'
      using errcode = '42501';
  end if;

  if v_share.ends_at <= now() then
    perform private.purge_expired_location_shares();
    raise exception 'Sharing has ended'
      using errcode = '22023';
  end if;

  select *
  into v_latest
  from public.location_places lp
  where lp.share_id = v_share.id
  order by lp.arrived_at desc, lp.id desc
  limit 1;

  if found and v_latest.latitude = v_latitude and v_latest.longitude = v_longitude then
    if v_latest.place_label is null and v_label is not null then
      update public.location_places lp
      set place_label = v_label
      where lp.id = v_latest.id;
    end if;

    return v_latest.id;
  end if;

  if found and v_latest.arrived_at > now() - interval '10 minutes' then
    return v_latest.id;
  end if;

  delete from public.location_places lp
  where lp.id in (
    select older.id
    from public.location_places older
    where older.share_id = v_share.id
    order by older.arrived_at desc, older.id desc
    offset 5
  );

  insert into public.location_places (
    share_id,
    couple_id,
    user_id,
    latitude,
    longitude,
    place_label
  )
  values (
    v_share.id,
    v_share.couple_id,
    v_share.user_id,
    v_latitude,
    v_longitude,
    v_label
  )
  returning id into v_place_id;

  return v_place_id;
end;
$$;

-- Opens the app, or a timer, and deletes shares whose window has already run out.
create or replace function public.purge_expired_location_shares()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  perform private.purge_expired_location_shares();
end;
$$;

revoke all on function public.start_location_share(integer) from public, anon;
revoke all on function public.stop_location_share(uuid) from public, anon;
revoke all on function public.record_location_place(uuid, double precision, double precision, text) from public, anon;
revoke all on function public.purge_expired_location_shares() from public, anon;

grant execute on function public.start_location_share(integer) to authenticated;
grant execute on function public.stop_location_share(uuid) to authenticated;
grant execute on function public.record_location_place(uuid, double precision, double precision, text) to authenticated;
grant execute on function public.purge_expired_location_shares() to authenticated;

-- Backup for shares whose phones never open again. Rows are already invisible once ends_at passes.
select cron.schedule(
  'purge-expired-location-shares',
  '*/15 * * * *',
  $$select private.purge_expired_location_shares()$$
);
