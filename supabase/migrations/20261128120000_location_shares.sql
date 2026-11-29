-- A timed, opt-in share of where one partner is. Off until that person starts it, and their
-- choice never turns on the other person's. Places are rounded to about a kilometer and only
-- exist while the share is still running. Clients cannot write these tables; the next migration's
-- functions validate every change and delete the rows when the share ends.

create table public.location_shares (
  id uuid primary key default extensions.gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint location_shares_window_check
    check (ends_at > started_at and ends_at <= started_at + interval '5 hours')
);

-- One share per person. Starting again returns the one already running, and an ended share is
-- deleted rather than kept as history.
create unique index location_shares_one_per_user_idx
  on public.location_shares (user_id);

create index location_shares_couple_id_idx
  on public.location_shares (couple_id);

create table public.location_places (
  id uuid primary key default extensions.gen_random_uuid(),
  share_id uuid not null references public.location_shares (id) on delete cascade,
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- numeric(6,2) cannot hold a street-level coordinate. The record function also rounds.
  latitude numeric(6, 2) not null,
  longitude numeric(6, 2) not null,
  place_label text,
  arrived_at timestamptz not null default now(),
  constraint location_places_latitude_check
    check (latitude >= -90 and latitude <= 90),
  constraint location_places_longitude_check
    check (longitude >= -180 and longitude <= 180),
  constraint location_places_not_null_island_check
    check (not (latitude = 0 and longitude = 0)),
  constraint location_places_label_check
    check (
      place_label is null
      or (
        char_length(place_label) between 1 and 40
        and place_label !~ '[0-9]'
      )
    )
);

create index location_places_share_arrived_idx
  on public.location_places (share_id, arrived_at desc);

alter table public.location_shares enable row level security;
alter table public.location_places enable row level security;

create policy location_shares_select_live_members
on public.location_shares
for select
to authenticated
using (
  ends_at > now()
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
      and ls.ends_at > now()
  )
);

revoke all on table public.location_shares from anon, authenticated;
revoke all on table public.location_places from anon, authenticated;
grant select on table public.location_shares to authenticated;
grant select on table public.location_places to authenticated;

-- One invitation when a share starts, behind its own preference. The share itself is still off
-- until that person starts it.
alter table public.notification_preferences
  add column if not exists location_enabled boolean not null default true;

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
      'location_share'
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
    when 'location_share' then
      return v_location_enabled;
    else
      return false;
  end case;
end;
$$;

revoke all on function private.user_allows_notification(uuid, text) from public;

-- Both partners' apps hear about a new place, and about the share disappearing when it is stopped.
-- Realtime only delivers rows the subscriber can select, so an ended or other-couple share stays put.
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
      and tablename = 'location_shares'
  ) then
    alter publication supabase_realtime add table public.location_shares;
  end if;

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
      and tablename = 'location_places'
  ) then
    alter publication supabase_realtime add table public.location_places;
  end if;
end;
$$;
