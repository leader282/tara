-- Doodle and guess, second edition: round options (a drawing timer, a guess timer, and a
-- pick-from-four mode), a way to end a round when the guess timer runs out, and a private
-- Realtime channel so a partner who is online can watch the drawing happen live.

-- Realtime channels ------------------------------------------------------------------------------

-- Couple channels are named <kind>:<couple id>. Only the couple's two active members can join one,
-- send on it, or see who's there. Broadcasts are never stored.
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
  if v_kind not in ('tap-together', 'doodle-live') then
    return false;
  end if;

  v_couple_id := private.try_parse_uuid(substring(channel_topic from char_length(v_kind) + 2));

  return v_couple_id is not null
    and private.is_active_couple_member(v_couple_id, target_user_id);
end;
$$;

revoke all on function private.can_use_couple_channel(text, uuid) from public;
grant execute on function private.can_use_couple_channel(text, uuid) to authenticated;

-- Round options ---------------------------------------------------------------------------------

-- Cleans what the drawer chose: { draw_seconds, guess_seconds, choices }. Unknown keys are dropped.
create or replace function private.clean_doodle_options(
  p_options jsonb,
  p_word text
)
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_options jsonb := coalesce(p_options, '{}'::jsonb);
  v_clean jsonb := '{}'::jsonb;
  v_seconds integer;
  v_choice text;
  v_choices text[] := array[]::text[];
begin
  if jsonb_typeof(v_options) is distinct from 'object' then
    raise exception 'Those round settings aren''t available'
      using errcode = '22023';
  end if;

  if v_options ? 'draw_seconds' and jsonb_typeof(v_options -> 'draw_seconds') <> 'null' then
    v_seconds := private.game_choice_index(v_options -> 'draw_seconds', 1000);
    if v_seconds is null or v_seconds not in (30, 60, 90) then
      raise exception 'Those round settings aren''t available'
        using errcode = '22023';
    end if;
    v_clean := v_clean || jsonb_build_object('draw_seconds', v_seconds);
  end if;

  if v_options ? 'guess_seconds' and jsonb_typeof(v_options -> 'guess_seconds') <> 'null' then
    v_seconds := private.game_choice_index(v_options -> 'guess_seconds', 1000);
    if v_seconds is null or v_seconds not in (30, 60, 90) then
      raise exception 'Those round settings aren''t available'
        using errcode = '22023';
    end if;
    v_clean := v_clean || jsonb_build_object('guess_seconds', v_seconds);
  end if;

  if v_options ? 'choices' and jsonb_typeof(v_options -> 'choices') <> 'null' then
    if jsonb_typeof(v_options -> 'choices') <> 'array' or jsonb_array_length(v_options -> 'choices') <> 4 then
      raise exception 'Pick-from-four needs four words'
        using errcode = '22023';
    end if;

    for v_choice in
      select lower(regexp_replace(btrim(c.value), '\s+', ' ', 'g'))
      from jsonb_array_elements_text(v_options -> 'choices') as c(value)
    loop
      if char_length(v_choice) not between 2 and 32 or v_choice !~ '^[[:alpha:]][[:alpha:] ''-]*$' then
        raise exception 'Pick-from-four needs four words'
          using errcode = '22023';
      end if;
      v_choices := v_choices || v_choice;
    end loop;

    if (select count(distinct c) from unnest(v_choices) as c) <> 4 or not (p_word = any(v_choices)) then
      raise exception 'Pick-from-four needs four words'
        using errcode = '22023';
    end if;

    -- Shuffle here so the drawer's phone can't always put the answer in the same spot.
    v_clean := v_clean || jsonb_build_object(
      'choices',
      (select jsonb_agg(c order by md5(c || gen_random_uuid()::text)) from unnest(v_choices) as c)
    );
  end if;

  return v_clean;
end;
$$;

revoke all on function private.clean_doodle_options(jsonb, text) from public;

-- Starting a round ------------------------------------------------------------------------------

drop function if exists public.start_doodle_round(text, jsonb);

create or replace function public.start_doodle_round(
  p_word text,
  p_strokes jsonb,
  p_options jsonb default '{}'::jsonb
)
returns table (
  game_session_id uuid
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_couple_id uuid;
  v_partner_user_id uuid;
  v_word text := lower(regexp_replace(btrim(coalesce(p_word, '')), '\s+', ' ', 'g'));
  v_strokes jsonb;
  v_options jsonb;
  v_max_guesses integer;
  v_session public.game_sessions%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  if char_length(v_word) not between 2 and 32 or v_word !~ '^[[:alpha:]][[:alpha:] ''-]*$' then
    raise exception 'Pick a word to draw'
      using errcode = '22023';
  end if;

  v_strokes := private.clean_doodle_strokes(p_strokes);
  v_options := private.clean_doodle_options(p_options, v_word);
  -- Four choices make it easier, so there's one try instead of three.
  v_max_guesses := case when v_options ? 'choices' then 1 else 3 end;

  select pair.couple_id, pair.partner_user_id
  into v_couple_id, v_partner_user_id
  from private.require_game_pair(v_user_id) as pair;

  perform 1
  from public.couples c
  where c.id = v_couple_id
  for update;

  if exists (
    select 1
    from public.game_sessions gs
    where gs.couple_id = v_couple_id
      and gs.game_type = 'doodle_guess'
      and gs.status = 'active'
  ) then
    raise exception 'A doodle is already waiting to be guessed'
      using errcode = '23514';
  end if;

  -- The word itself stays in the drawer's answer row until the round is over.
  insert into public.game_sessions (couple_id, game_type, created_by, current_turn_user_id, state, last_move_at)
  values (
    v_couple_id,
    'doodle_guess',
    v_user_id,
    v_partner_user_id,
    jsonb_build_object(
      'strokes', v_strokes,
      'word_pattern', regexp_replace(v_word, '[[:alpha:]]', '_', 'g'),
      'guesses', '[]'::jsonb,
      'max_guesses', v_max_guesses
    ) || v_options,
    now()
  )
  returning * into v_session;

  insert into public.game_answers (game_session_id, user_id, answer)
  values (v_session.id, v_user_id, jsonb_build_object('word', v_word));

  perform private.enqueue_game_notification(
    v_session,
    v_partner_user_id,
    'game_invite',
    format('✏️ %s drew something for you', private.notification_display_name(v_user_id)),
    case
      when v_options ? 'choices' then 'Can you pick the right word? You get one try.'
      when v_options ? 'guess_seconds' then format('Can you guess it in %s seconds?', v_options ->> 'guess_seconds')
      else 'Can you guess what it is? You get three tries.'
    end
  );

  return query select v_session.id;
end;
$$;

-- Guess timer -----------------------------------------------------------------------------------

-- The guess timer starts the first time the guesser opens the round, not when it was sent.
create or replace function public.open_doodle_round(
  p_game_session_id uuid
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.game_sessions%rowtype;
  v_deadline timestamptz;
begin
  v_session := private.lock_game_session_for_member(p_game_session_id, v_user_id);

  if v_session.game_type <> 'doodle_guess' then
    raise exception 'Game not found'
      using errcode = 'P0002';
  end if;

  if v_session.status <> 'active'
    or v_session.created_by = v_user_id
    or not (v_session.state ? 'guess_seconds')
  then
    return (v_session.state ->> 'guess_deadline')::timestamptz;
  end if;

  if v_session.state ? 'guess_deadline' then
    return (v_session.state ->> 'guess_deadline')::timestamptz;
  end if;

  v_deadline := now() + make_interval(secs => (v_session.state ->> 'guess_seconds')::integer);

  update public.game_sessions gs
  set state = gs.state || jsonb_build_object('guess_deadline', v_deadline),
      last_move_at = now()
  where gs.id = v_session.id;

  return v_deadline;
end;
$$;

-- Finishes a timed round as not guessed. A little grace covers a slow connection.
create or replace function private.finish_doodle_timed_out(
  p_session public.game_sessions
)
returns public.game_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.game_sessions%rowtype := p_session;
  v_word text;
  v_guesser_id uuid;
begin
  select ga.answer ->> 'word'
  into v_word
  from public.game_answers ga
  where ga.game_session_id = v_session.id
    and ga.user_id = v_session.created_by;

  update public.game_sessions gs
  set state = gs.state || jsonb_build_object(
        'result', jsonb_build_object('guessed', false, 'word', v_word, 'timed_out', true)
      ),
      status = 'finished',
      current_turn_user_id = null,
      winner_user_id = null,
      move_count = gs.move_count + 1,
      last_move_at = now(),
      finished_at = now()
  where gs.id = v_session.id
  returning * into v_session;

  perform private.add_game_timeline_item(v_session.id);

  v_guesser_id := private.game_partner_id(v_session.couple_id, v_session.created_by);
  perform private.enqueue_game_notification(
    v_session,
    v_session.created_by,
    'game_result',
    format('⏱️ Time ran out on your doodle'),
    format('%s didn''t get it in time. See what they tried.', private.notification_display_name(v_guesser_id))
  );

  return v_session;
end;
$$;

revoke all on function private.finish_doodle_timed_out(public.game_sessions) from public;

create or replace function public.expire_doodle_round(
  p_game_session_id uuid
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.game_sessions%rowtype;
  v_deadline timestamptz;
begin
  v_session := private.lock_game_session_for_member(p_game_session_id, v_user_id);

  if v_session.game_type <> 'doodle_guess' then
    raise exception 'Game not found'
      using errcode = 'P0002';
  end if;

  if v_session.status <> 'active' then
    return v_session.status;
  end if;

  v_deadline := (v_session.state ->> 'guess_deadline')::timestamptz;
  if v_deadline is null or now() < v_deadline then
    return v_session.status;
  end if;

  v_session := private.finish_doodle_timed_out(v_session);
  return v_session.status;
end;
$$;

-- Guessing --------------------------------------------------------------------------------------

create or replace function public.submit_doodle_guess(
  p_game_session_id uuid,
  p_guess text
)
returns table (
  game_session_id uuid,
  status text,
  is_correct boolean,
  guesses_left integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.game_sessions%rowtype;
  v_guess text := regexp_replace(btrim(coalesce(p_guess, '')), '\s+', ' ', 'g');
  v_word text;
  v_is_correct boolean;
  v_guesses jsonb;
  v_max_guesses integer;
  v_guesses_left integer;
  v_status text := 'active';
  v_sender_name text;
  v_deadline timestamptz;
begin
  v_session := private.lock_game_session_for_member(p_game_session_id, v_user_id);

  if v_session.game_type <> 'doodle_guess' then
    raise exception 'Game not found'
      using errcode = 'P0002';
  end if;

  if v_session.status <> 'active' then
    raise exception 'This game has already finished'
      using errcode = '23514';
  end if;

  if v_session.created_by = v_user_id then
    raise exception 'Only your partner can guess this doodle'
      using errcode = '42501';
  end if;

  -- Five seconds of grace for a guess sent just as the timer ran out.
  v_deadline := (v_session.state ->> 'guess_deadline')::timestamptz;
  if v_deadline is not null and now() > v_deadline + interval '5 seconds' then
    v_session := private.finish_doodle_timed_out(v_session);
    return query select v_session.id, v_session.status, false, 0;
    return;
  end if;

  if char_length(v_guess) = 0 then
    raise exception 'Type a guess first'
      using errcode = '22023';
  end if;

  if char_length(v_guess) > 40 then
    raise exception 'Keep your guess short'
      using errcode = '22001';
  end if;

  if v_session.state ? 'choices'
    and not (v_session.state -> 'choices') ? lower(v_guess)
  then
    raise exception 'Pick one of the four words'
      using errcode = '22023';
  end if;

  select ga.answer ->> 'word'
  into v_word
  from public.game_answers ga
  where ga.game_session_id = v_session.id
    and ga.user_id = v_session.created_by;

  if v_word is null then
    raise exception 'Game not found'
      using errcode = 'P0002';
  end if;

  v_is_correct := case
    when v_session.state ? 'choices' then lower(v_guess) = v_word
    else private.doodle_guess_matches(v_guess, v_word)
  end;
  v_guesses := coalesce(v_session.state -> 'guesses', '[]'::jsonb)
    || jsonb_build_array(jsonb_build_object('text', v_guess, 'correct', v_is_correct));
  v_max_guesses := coalesce((v_session.state ->> 'max_guesses')::integer, 3);
  v_guesses_left := greatest(v_max_guesses - jsonb_array_length(v_guesses), 0);

  if v_is_correct or v_guesses_left = 0 then
    v_status := 'finished';
  end if;

  update public.game_sessions gs
  set state = case
        when v_status = 'finished' then
          gs.state || jsonb_build_object(
            'guesses', v_guesses,
            'result', jsonb_build_object('guessed', v_is_correct, 'word', v_word)
          )
        else gs.state || jsonb_build_object('guesses', v_guesses)
      end,
      status = v_status,
      current_turn_user_id = case when v_status = 'finished' then null else gs.current_turn_user_id end,
      winner_user_id = case when v_is_correct then v_user_id else null end,
      move_count = gs.move_count + 1,
      last_move_at = now(),
      finished_at = case when v_status = 'finished' then now() else null end
  where gs.id = v_session.id
  returning * into v_session;

  if v_status = 'finished' then
    perform private.add_game_timeline_item(v_session.id);

    v_sender_name := private.notification_display_name(v_user_id);
    perform private.enqueue_game_notification(
      v_session,
      v_session.created_by,
      'game_result',
      case
        when v_is_correct then format('✏️ %s guessed your doodle!', v_sender_name)
        else format('✏️ %s couldn''t quite guess your doodle', v_sender_name)
      end,
      case
        when v_is_correct then 'Draw them another one whenever you like.'
        else 'See what they guessed, then it''s their turn to draw.'
      end
    );
  end if;

  return query select v_session.id, v_status, v_is_correct, v_guesses_left;
end;
$$;

-- Watching live ---------------------------------------------------------------------------------

-- Asks the partner to come watch a doodle being drawn right now. Like Tap together, it only makes
-- sense in the moment, so it's skipped during their quiet hours and sent at most every ten minutes.
create or replace function public.invite_partner_to_watch_doodle()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_couple_id uuid;
  v_partner_user_id uuid;
  v_deliver_at timestamptz;
  v_notification_id uuid;
begin
  select pair.couple_id, pair.partner_user_id
  into v_couple_id, v_partner_user_id
  from private.require_game_pair(v_user_id) as pair;

  if not private.user_allows_notification(v_partner_user_id, 'game_invite') then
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
    notification_type => 'game_invite',
    notification_title => format('✏️ %s is drawing for you right now', private.notification_display_name(v_user_id)),
    notification_body => 'Open Tara to watch it come together, then guess.',
    notification_data => jsonb_build_object('type', 'game_invite', 'game_type', 'doodle_live'),
    source_table => 'couples',
    source_id => v_couple_id,
    dedupe_key => format('doodle_live_invite:%s:%s', v_user_id, floor(extract(epoch from now()) / 600)::bigint),
    requested_at => now()
  );

  return case when v_notification_id is null then 'already_invited' else 'sent' end;
end;
$$;

revoke all on function public.start_doodle_round(text, jsonb, jsonb) from public, anon;
revoke all on function public.open_doodle_round(uuid) from public, anon;
revoke all on function public.expire_doodle_round(uuid) from public, anon;
revoke all on function public.submit_doodle_guess(uuid, text) from public, anon;
revoke all on function public.invite_partner_to_watch_doodle() from public, anon;

grant execute on function public.start_doodle_round(text, jsonb, jsonb) to authenticated;
grant execute on function public.open_doodle_round(uuid) to authenticated;
grant execute on function public.expire_doodle_round(uuid) to authenticated;
grant execute on function public.submit_doodle_guess(uuid, text) to authenticated;
grant execute on function public.invite_partner_to_watch_doodle() to authenticated;
