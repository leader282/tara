-- Games the two partners play together. Every round or match is a game_sessions row that both
-- partners can read. Anything that has to stay hidden until both have played (This or That picks,
-- Guess my answer answers, the word behind a doodle) lives in game_answers, and only reaches the
-- partner once the session is finished. Clients can't write either table directly; the RPCs in
-- the next migration validate every change.

create table public.game_sessions (
  id uuid primary key default extensions.gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  game_type text not null,
  status text not null default 'active',
  created_by uuid references auth.users(id) on delete set null,
  current_turn_user_id uuid references auth.users(id) on delete set null,
  winner_user_id uuid references auth.users(id) on delete set null,
  submitted_user_ids uuid[] not null default '{}'::uuid[],
  state jsonb not null default '{}'::jsonb,
  move_count integer not null default 0,
  last_move_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint game_sessions_type_check
    check (game_type in ('this_or_that', 'guess_my_answer', 'doodle_guess', 'tic_tac_toe', 'dots_and_boxes')),
  constraint game_sessions_status_check
    check (status in ('active', 'finished', 'cancelled')),
  constraint game_sessions_finished_at_check
    check ((status = 'active') = (finished_at is null)),
  constraint game_sessions_state_object_check
    check (jsonb_typeof(state) = 'object'),
  -- Doodles keep their strokes here; this comfortably fits a detailed drawing.
  constraint game_sessions_state_size_check
    check (octet_length(state::text) <= 200000),
  constraint game_sessions_move_count_check
    check (move_count >= 0)
);

create index game_sessions_couple_created_at_idx
  on public.game_sessions(couple_id, created_at desc);

-- One round of each game at a time keeps the Play tab calm and makes "start" safe to retry.
create unique index game_sessions_one_active_per_type_idx
  on public.game_sessions(couple_id, game_type)
  where status = 'active';

create index game_sessions_created_by_idx
  on public.game_sessions(created_by);

create index game_sessions_current_turn_user_id_idx
  on public.game_sessions(current_turn_user_id);

create index game_sessions_winner_user_id_idx
  on public.game_sessions(winner_user_id);

create table public.game_answers (
  id uuid primary key default extensions.gen_random_uuid(),
  game_session_id uuid not null references public.game_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  answer jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint game_answers_session_user_key
    unique (game_session_id, user_id),
  constraint game_answers_answer_object_check
    check (jsonb_typeof(answer) = 'object'),
  constraint game_answers_answer_size_check
    check (octet_length(answer::text) <= 8000)
);

create index game_answers_user_id_idx
  on public.game_answers(user_id);

create trigger set_game_sessions_updated_at
before update on public.game_sessions
for each row
execute function public.set_updated_at();

create trigger set_game_answers_updated_at
before update on public.game_answers
for each row
execute function public.set_updated_at();

-- A partner's answers become readable only when the round is finished, never while it's still
-- being played or after it was ended early.
create or replace function private.game_answers_are_revealed(
  target_game_session_id uuid,
  viewer_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.game_sessions gs
    where gs.id = target_game_session_id
      and gs.status = 'finished'
      and private.is_active_couple_member(gs.couple_id, viewer_user_id)
  );
$$;

revoke all on function private.game_answers_are_revealed(uuid, uuid) from public;
grant execute on function private.game_answers_are_revealed(uuid, uuid) to authenticated;

alter table public.game_sessions enable row level security;
alter table public.game_answers enable row level security;

create policy game_sessions_select_active_members
on public.game_sessions
for select
to authenticated
using (private.is_active_couple_member(couple_id));

create policy game_answers_select_own_or_revealed
on public.game_answers
for select
to authenticated
using (
  user_id = (select auth.uid())
  or private.game_answers_are_revealed(game_session_id)
);

revoke all on table public.game_sessions from anon, authenticated;
revoke all on table public.game_answers from anon, authenticated;
grant select on table public.game_sessions to authenticated;
grant select on table public.game_answers to authenticated;

-- Notifications: game invitations, "your turn", and results, behind their own preference.
alter table public.notification_preferences
  add column if not exists games_enabled boolean not null default true;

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
      'game_result'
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
begin
  if target_user_id is null then
    return false;
  end if;

  select
    np.presence_enabled,
    np.rituals_enabled,
    np.capsules_enabled,
    np.countdown_enabled,
    np.games_enabled
  into
    v_presence_enabled,
    v_rituals_enabled,
    v_capsules_enabled,
    v_countdown_enabled,
    v_games_enabled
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
    else
      return false;
  end case;
end;
$$;

revoke all on function private.user_allows_notification(uuid, text) from public;

-- Timeline: finished games and moments of holding on together.
alter table public.timeline_items
  drop constraint if exists timeline_items_type_check;

alter table public.timeline_items
  add constraint timeline_items_type_check
  check (
    type in (
      'presence_sent',
      'ritual_completed',
      'capsule_created',
      'capsule_opened',
      'countdown_updated',
      'parallel_moment_completed',
      'game_finished',
      'tap_together'
    )
  );

-- Stream game changes to both partners' apps. Realtime only delivers rows the subscriber can
-- select, so the session policy above keeps other couples out. Answers aren't published: a
-- finished session row is the signal to fetch them.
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
      and tablename = 'game_sessions'
  ) then
    alter publication supabase_realtime add table public.game_sessions;
  end if;
end;
$$;

-- Tap together runs over a private Realtime channel named tap-together:<couple id>. Only the
-- couple's two active members can join it, send touches on it, or see who's there.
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
  v_couple_id uuid;
begin
  if channel_topic is null or channel_topic not like 'tap-together:%' then
    return false;
  end if;

  v_couple_id := private.try_parse_uuid(substring(channel_topic from char_length('tap-together:') + 1));

  return v_couple_id is not null
    and private.is_active_couple_member(v_couple_id, target_user_id);
end;
$$;

revoke all on function private.can_use_couple_channel(text, uuid) from public;
grant execute on function private.can_use_couple_channel(text, uuid) to authenticated;

do $$
begin
  if to_regclass('realtime.messages') is null then
    return;
  end if;

  drop policy if exists couple_channel_receive on realtime.messages;
  drop policy if exists couple_channel_send on realtime.messages;

  create policy couple_channel_receive
  on realtime.messages
  for select
  to authenticated
  using (
    realtime.messages.extension in ('broadcast', 'presence')
    and private.can_use_couple_channel((select realtime.topic()))
  );

  create policy couple_channel_send
  on realtime.messages
  for insert
  to authenticated
  with check (
    realtime.messages.extension in ('broadcast', 'presence')
    and private.can_use_couple_channel((select realtime.topic()))
  );
end;
$$;
