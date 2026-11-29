-- A note pinned where you are ("At the bus stand"). Both partners see it on the map for a week.
-- Only the person who wrote it can delete it. Clients cannot write the table directly.

create table public.location_notes (
  id uuid primary key default extensions.gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  body text not null,
  latitude numeric(9, 6) not null,
  longitude numeric(9, 6) not null,
  place_label text,
  created_at timestamptz not null default now(),
  constraint location_notes_body_check
    check (char_length(body) between 1 and 120 and body = btrim(body)),
  constraint location_notes_latitude_check
    check (latitude >= -90 and latitude <= 90),
  constraint location_notes_longitude_check
    check (longitude >= -180 and longitude <= 180),
  constraint location_notes_not_null_island_check
    check (not (latitude = 0 and longitude = 0)),
  constraint location_notes_label_check
    check (
      place_label is null
      or (
        char_length(place_label) between 1 and 40
        and place_label !~ '[0-9]'
      )
    )
);

create index location_notes_couple_created_idx
  on public.location_notes (couple_id, created_at desc);

create index location_notes_user_id_idx
  on public.location_notes (user_id);

alter table public.location_notes enable row level security;

create policy location_notes_select_recent_members
on public.location_notes
for select
to authenticated
using (
  created_at > now() - interval '7 days'
  and private.is_active_couple_member(couple_id)
);

revoke all on table public.location_notes from anon, authenticated;
grant select on table public.location_notes to authenticated;

alter table public.notification_queue
  drop constraint if exists notification_queue_type_check;

alter table public.notification_queue
  add constraint notification_queue_type_check
  check (
    type in (
      'presence_pulse',
      'ritual_ready',
      'ritual_reminder',
      'capsule_unlocked',
      'countdown_reminder',
      'system_test',
      'game_invite',
      'game_turn',
      'game_result',
      'location_share',
      'location_note'
    )
  );

create or replace function private.user_allows_notification(
  target_user_id uuid,
  notification_type text
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_type text := lower(btrim(coalesce(notification_type, '')));
  v_presence_enabled boolean;
  v_rituals_enabled boolean;
  v_capsules_enabled boolean;
  v_countdown_enabled boolean;
  v_games_enabled boolean;
  v_location_enabled boolean;
begin
  if target_user_id is null then
    return false;
  end if;

  select
    np.presence_enabled,
    np.rituals_enabled,
    np.capsules_enabled,
    np.countdown_enabled,
    np.games_enabled,
    np.location_enabled
  into
    v_presence_enabled,
    v_rituals_enabled,
    v_capsules_enabled,
    v_countdown_enabled,
    v_games_enabled,
    v_location_enabled
  from public.notification_preferences np
  where np.user_id = target_user_id;

  if not found then
    return false;
  end if;

  case v_type
    when 'presence_pulse' then
      return v_presence_enabled;
    when 'ritual_ready', 'ritual_reminder' then
      return v_rituals_enabled;
    when 'capsule_unlocked' then
      return v_capsules_enabled;
    when 'countdown_reminder' then
      return v_countdown_enabled;
    when 'game_invite', 'game_turn', 'game_result' then
      return v_games_enabled;
    when 'location_share', 'location_note' then
      return v_location_enabled;
    else
      return false;
  end case;
end;
$$;

revoke all on function private.user_allows_notification(uuid, text) from public;

create or replace function private.purge_old_location_notes()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.location_notes ln
  where ln.created_at <= now() - interval '7 days';
$$;

revoke all on function private.purge_old_location_notes() from public;

create or replace function public.drop_location_note(
  p_body text,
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
  v_couple_id uuid;
  v_partner_user_id uuid;
  v_body text := regexp_replace(btrim(coalesce(p_body, '')), '\s+', ' ', 'g');
  v_latitude numeric(9, 6);
  v_longitude numeric(9, 6);
  v_note_id uuid;
  v_deliver_at timestamptz;
begin
  select pair.couple_id, pair.partner_user_id
  into v_couple_id, v_partner_user_id
  from private.require_location_pair(v_user_id) as pair;

  if char_length(v_body) < 1 or char_length(v_body) > 120 then
    raise exception 'Write a short note, up to 120 characters'
      using errcode = '22023';
  end if;

  if p_latitude is null or p_longitude is null
    or p_latitude <> p_latitude or p_longitude <> p_longitude
    or abs(p_latitude) > 90 or abs(p_longitude) > 180
  then
    raise exception 'That place could not be saved'
      using errcode = '22023';
  end if;

  v_latitude := round(p_latitude::numeric, 6);
  v_longitude := round(p_longitude::numeric, 6);

  if v_latitude = 0 and v_longitude = 0 then
    raise exception 'That place could not be saved'
      using errcode = '22023';
  end if;

  perform private.purge_old_location_notes();

  insert into public.location_notes (couple_id, user_id, body, latitude, longitude, place_label)
  values (
    v_couple_id,
    v_user_id,
    v_body,
    v_latitude,
    v_longitude,
    private.clean_place_label(p_place_label)
  )
  returning id into v_note_id;

  if private.user_allows_notification(v_partner_user_id, 'location_note') then
    v_deliver_at := private.next_allowed_notification_at(v_partner_user_id, now());

    -- A note is about right now. One that would arrive more than an hour late is not sent.
    if v_deliver_at is not null and v_deliver_at < now() + interval '1 hour' then
      perform private.enqueue_notification(
        target_user_id => v_partner_user_id,
        target_couple_id => v_couple_id,
        notification_type => 'location_note',
        notification_title => format(
          '%s pinned a note on the map',
          private.notification_display_name(v_user_id)
        ),
        notification_body => 'Open Tara to see where.',
        notification_data => jsonb_build_object('type', 'location_note'),
        source_table => 'location_notes',
        source_id => v_note_id,
        dedupe_key => format('location_note:%s', v_note_id),
        requested_at => v_deliver_at
      );
    end if;
  end if;

  return v_note_id;
end;
$$;

create or replace function public.delete_location_note(
  p_note_id uuid
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_note public.location_notes%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  select *
  into v_note
  from public.location_notes ln
  where ln.id = p_note_id
  for update;

  if not found or not private.is_active_couple_member(v_note.couple_id, v_user_id) then
    raise exception 'That note could not be found'
      using errcode = 'P0002';
  end if;

  if v_note.user_id <> v_user_id then
    raise exception 'Only you can delete your own note'
      using errcode = '42501';
  end if;

  update public.notification_queue nq
  set status = 'skipped',
      skipped_at = now(),
      failure_code = 'source_cancelled',
      updated_at = now()
  where nq.source_table = 'location_notes'
    and nq.source_id = v_note.id
    and nq.status = 'pending';

  delete from public.location_notes ln
  where ln.id = v_note.id;

  return v_note.id;
end;
$$;

revoke all on function public.drop_location_note(text, double precision, double precision, text) from public, anon;
revoke all on function public.delete_location_note(uuid) from public, anon;

grant execute on function public.drop_location_note(text, double precision, double precision, text) to authenticated;
grant execute on function public.delete_location_note(uuid) to authenticated;

select cron.schedule(
  'purge-old-location-notes',
  '30 * * * *',
  $$select private.purge_old_location_notes()$$
);

do $$
begin
  if exists (
    select 1
    from pg_catalog.pg_publication
    where pubname = 'supabase_realtime'
  )
  and not exists (
    select 1
    from pg_catalog.pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'location_notes'
  ) then
    alter publication supabase_realtime add table public.location_notes;
  end if;
end;
$$;
