-- Song of the day: each partner can pick one YouTube song per day (in their own timezone) with an
-- optional note. Listening together happens over the private listen-together:<couple id> Realtime
-- channel; nothing about playback is stored.

create table public.song_picks (
  id uuid primary key default extensions.gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  picked_on date not null,
  video_id text not null,
  title text not null,
  channel text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint song_picks_one_per_day unique (user_id, picked_on),
  constraint song_picks_video_id_check check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  constraint song_picks_title_check check (char_length(title) between 1 and 150 and title = btrim(title)),
  constraint song_picks_channel_check
    check (channel is null or (char_length(channel) between 1 and 100 and channel = btrim(channel))),
  constraint song_picks_note_check
    check (note is null or (char_length(note) between 1 and 140 and note = btrim(note)))
);

create index song_picks_couple_picked_idx
  on public.song_picks (couple_id, picked_on desc, created_at desc);

alter table public.song_picks enable row level security;

create policy song_picks_select_members
on public.song_picks
for select
to authenticated
using (private.is_active_couple_member(couple_id));

revoke all on table public.song_picks from anon, authenticated;
grant select on table public.song_picks to authenticated;

-- Notifications -----------------------------------------------------------------------------------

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
      'location_note',
      'music'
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
    when 'presence_pulse', 'music' then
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

-- Realtime channel --------------------------------------------------------------------------------

create or replace function private.can_use_couple_channel(
  channel_topic text,
  target_user_id uuid default auth.uid()
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_kind text;
  v_couple_id uuid;
begin
  if channel_topic is null or position(':' in channel_topic) = 0 then
    return false;
  end if;

  v_kind := split_part(channel_topic, ':', 1);
  if v_kind not in ('tap-together', 'doodle-live', 'listen-together') then
    return false;
  end if;

  v_couple_id := private.try_parse_uuid(substring(channel_topic from char_length(v_kind) + 2));

  return v_couple_id is not null
    and private.is_active_couple_member(v_couple_id, target_user_id);
end;
$$;

revoke all on function private.can_use_couple_channel(text, uuid) from public;
grant execute on function private.can_use_couple_channel(text, uuid) to authenticated;

-- Picking a song ----------------------------------------------------------------------------------

create or replace function private.clean_song_text(p_value text, p_max integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(left(regexp_replace(btrim(coalesce(p_value, '')), '\s+', ' ', 'g'), p_max), '');
$$;

revoke all on function private.clean_song_text(text, integer) from public;

-- Picks (or replaces) today's song. Today is the picker's own day, from their profile timezone.
create or replace function public.share_song_of_the_day(
  p_video_id text,
  p_title text,
  p_channel text default null,
  p_note text default null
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
  v_video_id text := btrim(coalesce(p_video_id, ''));
  v_title text := private.clean_song_text(p_title, 150);
  v_note text := private.clean_song_text(p_note, 140);
  v_timezone text;
  v_today date;
  v_pick_id uuid;
  v_is_new boolean;
  v_deliver_at timestamptz;
begin
  select pair.couple_id, pair.partner_user_id
  into v_couple_id, v_partner_user_id
  from private.require_game_pair(v_user_id) as pair;

  if v_video_id !~ '^[A-Za-z0-9_-]{11}$' then
    raise exception 'That YouTube link could not be read'
      using errcode = '22023';
  end if;

  if v_title is null then
    raise exception 'Give the song a title'
      using errcode = '22023';
  end if;

  if p_note is not null and char_length(btrim(p_note)) > 140 then
    raise exception 'Keep the note to 140 characters'
      using errcode = '22023';
  end if;

  select p.timezone into v_timezone from public.profiles p where p.id = v_user_id;
  begin
    v_today := (now() at time zone coalesce(nullif(v_timezone, ''), 'UTC'))::date;
  exception when others then
    v_today := (now() at time zone 'UTC')::date;
  end;

  insert into public.song_picks (couple_id, user_id, picked_on, video_id, title, channel, note)
  values (v_couple_id, v_user_id, v_today, v_video_id, v_title, private.clean_song_text(p_channel, 100), v_note)
  on conflict (user_id, picked_on) do update
    set video_id = excluded.video_id,
        title = excluded.title,
        channel = excluded.channel,
        note = excluded.note,
        couple_id = excluded.couple_id,
        updated_at = now()
  returning id, (xmax = 0) into v_pick_id, v_is_new;

  if v_is_new and private.user_allows_notification(v_partner_user_id, 'music') then
    v_deliver_at := private.next_allowed_notification_at(v_partner_user_id, now());
    if v_deliver_at is not null then
      perform private.enqueue_notification(
        target_user_id => v_partner_user_id,
        target_couple_id => v_couple_id,
        notification_type => 'music',
        notification_title => format('🎵 %s picked a song for today', private.notification_display_name(v_user_id)),
        notification_body => v_title,
        notification_data => jsonb_build_object('type', 'music', 'music_kind', 'song'),
        source_table => 'song_picks',
        source_id => v_pick_id,
        dedupe_key => format('song_of_the_day:%s:%s', v_user_id, v_today),
        requested_at => v_deliver_at
      );
    end if;
  end if;

  return v_pick_id;
end;
$$;

-- Asks the partner to open Tara and listen along right now.
create or replace function public.invite_partner_to_listen(
  p_title text default null
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_couple_id uuid;
  v_partner_user_id uuid;
  v_title text := private.clean_song_text(p_title, 150);
  v_deliver_at timestamptz;
  v_notification_id uuid;
begin
  select pair.couple_id, pair.partner_user_id
  into v_couple_id, v_partner_user_id
  from private.require_game_pair(v_user_id) as pair;

  if not private.user_allows_notification(v_partner_user_id, 'music') then
    return 'muted';
  end if;

  v_deliver_at := private.next_allowed_notification_at(v_partner_user_id, now());
  if v_deliver_at is null then
    return 'muted';
  end if;

  if v_deliver_at > now() + interval '1 minute' then
    return 'quiet_hours';
  end if;

  v_notification_id := private.enqueue_notification(
    target_user_id => v_partner_user_id,
    target_couple_id => v_couple_id,
    notification_type => 'music',
    notification_title => format('🎧 %s wants to listen together', private.notification_display_name(v_user_id)),
    notification_body => coalesce(format('Open Tara to hear %s at the same time.', v_title), 'Open Tara to hear the same song at the same time.'),
    notification_data => jsonb_build_object('type', 'music', 'music_kind', 'listen'),
    source_table => 'couples',
    source_id => v_couple_id,
    dedupe_key => format('listen_invite:%s:%s', v_user_id, floor(extract(epoch from now()) / 600)::bigint),
    requested_at => now()
  );

  return case when v_notification_id is null then 'already_invited' else 'sent' end;
end;
$$;

revoke all on function public.share_song_of_the_day(text, text, text, text) from public, anon;
revoke all on function public.invite_partner_to_listen(text) from public, anon;

grant execute on function public.share_song_of_the_day(text, text, text, text) to authenticated;
grant execute on function public.invite_partner_to_listen(text) to authenticated;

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
      and tablename = 'song_picks'
  ) then
    alter publication supabase_realtime add table public.song_picks;
  end if;
end;
$$;
