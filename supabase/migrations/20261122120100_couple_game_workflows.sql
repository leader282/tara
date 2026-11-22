-- Every write to game_sessions and game_answers goes through these functions, so a round can't be
-- answered twice, a board can't be played out of turn, and nothing that's still hidden (a pick, an
-- answer, the word behind a doodle) reaches a timeline row or a notification early.

-- Helpers ---------------------------------------------------------------------------------------

create or replace function private.game_partner_id(
  target_couple_id uuid,
  target_user_id uuid
)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select cm.user_id
  from public.couple_members cm
  join public.couples c
    on c.id = cm.couple_id
   and c.status = 'active'
  where cm.couple_id = target_couple_id
    and cm.status = 'active'
    and cm.user_id <> target_user_id
  order by cm.joined_at, cm.user_id
  limit 1;
$$;

-- The caller's couple and partner, for starting something new.
create or replace function private.require_game_pair(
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
    raise exception 'Games need both partners in your couple space'
      using errcode = '23514';
  end if;

  return query select v_couple_ids[1], v_partner_user_id;
end;
$$;

-- Locks a session for the rest of the transaction. Anyone outside the couple is told it doesn't
-- exist rather than that they can't see it.
create or replace function private.lock_game_session_for_member(
  target_game_session_id uuid,
  target_user_id uuid
)
returns public.game_sessions
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_session public.game_sessions%rowtype;
begin
  if target_user_id is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  select *
  into v_session
  from public.game_sessions gs
  where gs.id = target_game_session_id
  for update;

  if not found or not private.is_active_couple_member(v_session.couple_id, target_user_id) then
    raise exception 'Game not found'
      using errcode = 'P0002';
  end if;

  return v_session;
end;
$$;

create or replace function private.game_display_name(
  target_game_type text
)
returns text
language sql
immutable
set search_path = ''
as $$
  select case target_game_type
    when 'this_or_that' then 'This or That'
    when 'guess_my_answer' then 'Guess my answer'
    when 'doodle_guess' then 'Doodle and guess'
    when 'tic_tac_toe' then 'tic-tac-toe'
    when 'dots_and_boxes' then 'dots and boxes'
    when 'tap_together' then 'Tap together'
    else 'a game'
  end;
$$;

create or replace function private.game_emoji(
  target_game_type text
)
returns text
language sql
immutable
set search_path = ''
as $$
  select case target_game_type
    when 'this_or_that' then '🌗'
    when 'guess_my_answer' then '💭'
    when 'doodle_guess' then '✏️'
    when 'tic_tac_toe' then '⭕'
    when 'dots_and_boxes' then '🔲'
    when 'tap_together' then '🫶'
    else '🎲'
  end;
$$;

-- A trimmed, single-spaced string from a JSON value, or null if it isn't a usable one.
create or replace function private.clean_game_text(
  value jsonb,
  max_length integer
)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(value) = 'string' then
      case
        when char_length(btrim(value #>> '{}')) between 1 and max_length
          then regexp_replace(btrim(value #>> '{}'), '\s+', ' ', 'g')
        else null
      end
    else null
  end;
$$;

-- A whole number from a JSON value in [0, option_count), or null.
create or replace function private.game_choice_index(
  value jsonb,
  option_count integer
)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(value) = 'number' then
      case
        when (value #>> '{}')::numeric = trunc((value #>> '{}')::numeric)
          and (value #>> '{}')::numeric >= 0
          and (value #>> '{}')::numeric < option_count
          then (value #>> '{}')::integer
        else null
      end
    else null
  end;
$$;

create or replace function private.clean_this_or_that_questions(
  p_questions jsonb
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_question jsonb;
  v_clean jsonb := '[]'::jsonb;
  v_id text;
  v_a text;
  v_b text;
begin
  if jsonb_typeof(p_questions) is distinct from 'array'
    or jsonb_array_length(p_questions) not between 3 and 10
  then
    raise exception 'Each round needs between 3 and 10 questions'
      using errcode = '22023';
  end if;

  for v_question in
    select q.value
    from jsonb_array_elements(p_questions) as q
  loop
    v_id := private.clean_game_text(v_question -> 'id', 40);
    v_a := private.clean_game_text(v_question -> 'a', 60);
    v_b := private.clean_game_text(v_question -> 'b', 60);

    if v_id is null or v_a is null or v_b is null then
      raise exception 'Game questions are not valid'
        using errcode = '22023';
    end if;

    v_clean := v_clean || jsonb_build_array(
      jsonb_strip_nulls(
        jsonb_build_object(
          'id', v_id,
          'a', v_a,
          'b', v_b,
          'a_emoji', private.clean_game_text(v_question -> 'a_emoji', 8),
          'b_emoji', private.clean_game_text(v_question -> 'b_emoji', 8)
        )
      )
    );
  end loop;

  return v_clean;
end;
$$;

create or replace function private.clean_guess_my_answer_questions(
  p_questions jsonb
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_question jsonb;
  v_clean jsonb := '[]'::jsonb;
  v_id text;
  v_prompt text;
  v_options jsonb;
  v_option jsonb;
  v_clean_options jsonb;
  v_option_text text;
begin
  if jsonb_typeof(p_questions) is distinct from 'array'
    or jsonb_array_length(p_questions) not between 3 and 10
  then
    raise exception 'Each round needs between 3 and 10 questions'
      using errcode = '22023';
  end if;

  for v_question in
    select q.value
    from jsonb_array_elements(p_questions) as q
  loop
    v_id := private.clean_game_text(v_question -> 'id', 40);
    v_prompt := private.clean_game_text(v_question -> 'prompt', 140);
    v_options := v_question -> 'options';

    if v_id is null
      or v_prompt is null
      or jsonb_typeof(v_options) is distinct from 'array'
      or jsonb_array_length(v_options) not between 2 and 4
    then
      raise exception 'Game questions are not valid'
        using errcode = '22023';
    end if;

    v_clean_options := '[]'::jsonb;
    for v_option in
      select o.value
      from jsonb_array_elements(v_options) as o
    loop
      v_option_text := private.clean_game_text(v_option, 60);
      if v_option_text is null then
        raise exception 'Game questions are not valid'
          using errcode = '22023';
      end if;
      v_clean_options := v_clean_options || to_jsonb(v_option_text);
    end loop;

    v_clean := v_clean || jsonb_build_array(
      jsonb_build_object('id', v_id, 'prompt', v_prompt, 'options', v_clean_options)
    );
  end loop;

  return v_clean;
end;
$$;

-- Checks an answer against the round's questions and returns only the fields the game uses.
create or replace function private.clean_game_answer(
  p_game_type text,
  p_questions jsonb,
  p_answer jsonb
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_question_count integer := jsonb_array_length(p_questions);
  v_picks jsonb;
  v_mine jsonb;
  v_guesses jsonb;
  v_clean_mine jsonb := '[]'::jsonb;
  v_clean_guesses jsonb := '[]'::jsonb;
  v_option_count integer;
  v_mine_index integer;
  v_guess_index integer;
begin
  if p_game_type = 'this_or_that' then
    v_picks := p_answer -> 'picks';

    if jsonb_typeof(v_picks) is distinct from 'array'
      or jsonb_array_length(v_picks) <> v_question_count
      or exists (
        select 1
        from jsonb_array_elements(v_picks) as pick
        where pick.value not in ('"a"'::jsonb, '"b"'::jsonb)
      )
    then
      raise exception 'Answer every question before sending'
        using errcode = '22023';
    end if;

    return jsonb_build_object('picks', v_picks);
  end if;

  if p_game_type = 'guess_my_answer' then
    v_mine := p_answer -> 'mine';
    v_guesses := p_answer -> 'guesses';

    if jsonb_typeof(v_mine) is distinct from 'array'
      or jsonb_typeof(v_guesses) is distinct from 'array'
      or jsonb_array_length(v_mine) <> v_question_count
      or jsonb_array_length(v_guesses) <> v_question_count
    then
      raise exception 'Answer every question before sending'
        using errcode = '22023';
    end if;

    for v_index in 0 .. v_question_count - 1 loop
      v_option_count := jsonb_array_length(p_questions -> v_index -> 'options');
      v_mine_index := private.game_choice_index(v_mine -> v_index, v_option_count);
      v_guess_index := private.game_choice_index(v_guesses -> v_index, v_option_count);

      if v_mine_index is null or v_guess_index is null then
        raise exception 'Answer every question before sending'
          using errcode = '22023';
      end if;

      v_clean_mine := v_clean_mine || to_jsonb(v_mine_index);
      v_clean_guesses := v_clean_guesses || to_jsonb(v_guess_index);
    end loop;

    return jsonb_build_object('mine', v_clean_mine, 'guesses', v_clean_guesses);
  end if;

  raise exception 'This game is played with moves, not answers'
    using errcode = '22023';
end;
$$;

-- What both partners see once a round with hidden answers is finished.
create or replace function private.game_answer_result(
  p_game_type text,
  p_question_count integer,
  first_user_id uuid,
  first_answer jsonb,
  second_user_id uuid,
  second_answer jsonb
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_matches integer;
  v_first_correct integer;
  v_second_correct integer;
begin
  if p_game_type = 'this_or_that' then
    select count(*)::integer
    into v_matches
    from generate_series(0, p_question_count - 1) as i
    where first_answer -> 'picks' -> i = second_answer -> 'picks' -> i;

    return jsonb_build_object('matches', v_matches, 'total', p_question_count);
  end if;

  select count(*)::integer
  into v_first_correct
  from generate_series(0, p_question_count - 1) as i
  where first_answer -> 'guesses' -> i = second_answer -> 'mine' -> i;

  select count(*)::integer
  into v_second_correct
  from generate_series(0, p_question_count - 1) as i
  where second_answer -> 'guesses' -> i = first_answer -> 'mine' -> i;

  return jsonb_build_object(
    'correct', jsonb_build_object(first_user_id::text, v_first_correct, second_user_id::text, v_second_correct),
    'total', p_question_count
  );
end;
$$;

create or replace function private.new_dots_and_boxes_state(
  first_player uuid,
  second_player uuid,
  box_rows integer,
  box_cols integer
)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'players', jsonb_build_array(first_player, second_player),
    'rows', box_rows,
    'cols', box_cols,
    'h', (select jsonb_agg(-1) from generate_series(1, (box_rows + 1) * box_cols)),
    'v', (select jsonb_agg(-1) from generate_series(1, box_rows * (box_cols + 1))),
    'boxes', (select jsonb_agg(-1) from generate_series(1, box_rows * box_cols)),
    'scores', jsonb_build_array(0, 0)
  );
$$;

-- Lowercase letters only, so "Ice-cream" and "ice cream" match.
create or replace function private.normalize_doodle_word(
  value text
)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(lower(coalesce(value, '')), '[^[:alpha:]]', '', 'g');
$$;

create or replace function private.doodle_guess_matches(
  guess text,
  word text
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  -- Forgives a plural either way: "cats" for "cat", "apples" for "apple", "bus" for "buses".
  select normalized.guess <> ''
    and normalized.guess in (
      normalized.word,
      normalized.word || 's',
      normalized.word || 'es',
      regexp_replace(normalized.word, 'e?s$', ''),
      regexp_replace(normalized.word, 's$', '')
    )
  from (
    select
      private.normalize_doodle_word(guess) as guess,
      private.normalize_doodle_word(word) as word
  ) as normalized;
$$;

-- Strokes are drawn on a 1000 x 1000 grid so they replay at any screen size.
create or replace function private.clean_doodle_strokes(
  p_strokes jsonb
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_stroke jsonb;
  v_clean jsonb := '[]'::jsonb;
  v_total_coordinates integer := 0;
  v_coordinate_count integer;
  v_color text;
  v_width numeric;
begin
  if jsonb_typeof(p_strokes) is distinct from 'array' or jsonb_array_length(p_strokes) = 0 then
    raise exception 'Draw something before sending'
      using errcode = '22023';
  end if;

  if jsonb_array_length(p_strokes) > 300 then
    raise exception 'This drawing is too detailed to send'
      using errcode = '22023';
  end if;

  for v_stroke in
    select s.value
    from jsonb_array_elements(p_strokes) as s
  loop
    v_color := private.clean_game_text(v_stroke -> 'c', 7);
    v_width := case when jsonb_typeof(v_stroke -> 'w') = 'number' then (v_stroke ->> 'w')::numeric else null end;

    if v_color is null
      or v_color !~ '^#[0-9A-Fa-f]{6}$'
      or v_width is null
      or v_width not between 1 and 40
      or jsonb_typeof(v_stroke -> 'p') is distinct from 'array'
    then
      raise exception 'This drawing can''t be sent'
        using errcode = '22023';
    end if;

    v_coordinate_count := jsonb_array_length(v_stroke -> 'p');
    v_total_coordinates := v_total_coordinates + v_coordinate_count;

    if v_coordinate_count < 2
      or v_coordinate_count % 2 <> 0
      or jsonb_path_exists(v_stroke -> 'p', '$[*] ? (@.type() != "number" || @ < 0 || @ > 1000)')
    then
      raise exception 'This drawing can''t be sent'
        using errcode = '22023';
    end if;

    if v_total_coordinates > 16000 then
      raise exception 'This drawing is too detailed to send'
        using errcode = '22023';
    end if;

    v_clean := v_clean || jsonb_build_array(
      jsonb_build_object(
        'c', lower(v_color),
        'w', round(v_width, 1),
        'p', (
          select jsonb_agg(round((point.value #>> '{}')::numeric) order by point.ordinality)
          from jsonb_array_elements(v_stroke -> 'p') with ordinality as point(value, ordinality)
        )
      )
    );
  end loop;

  return v_clean;
end;
$$;

-- Saves a finished round to the shared timeline, once.
create or replace function private.add_game_timeline_item(
  target_game_session_id uuid
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_session public.game_sessions%rowtype;
  v_result jsonb;
  v_subtitle text;
  v_payload jsonb;
  v_correct_total integer;
  v_total integer;
begin
  select *
  into v_session
  from public.game_sessions gs
  where gs.id = target_game_session_id;

  if not found or v_session.status <> 'finished' then
    return;
  end if;

  if exists (
    select 1
    from public.timeline_items ti
    where ti.couple_id = v_session.couple_id
      and ti.type = 'game_finished'
      and ti.payload ->> 'game_session_id' = v_session.id::text
  ) then
    return;
  end if;

  v_result := coalesce(v_session.state -> 'result', '{}'::jsonb);
  v_payload := jsonb_build_object('game_session_id', v_session.id, 'game_type', v_session.game_type);

  case v_session.game_type
    when 'this_or_that' then
      v_subtitle := format('Matched on %s of %s', v_result ->> 'matches', v_result ->> 'total');
      v_payload := v_payload || jsonb_build_object(
        'matches', (v_result ->> 'matches')::integer,
        'total', (v_result ->> 'total')::integer
      );
    when 'guess_my_answer' then
      select coalesce(sum(correct.value::integer), 0)::integer
      into v_correct_total
      from jsonb_each_text(coalesce(v_result -> 'correct', '{}'::jsonb)) as correct;
      v_total := coalesce((v_result ->> 'total')::integer, 0) * 2;
      v_subtitle := format('Guessed %s of %s between you', v_correct_total, v_total);
      v_payload := v_payload || jsonb_build_object('correct_total', v_correct_total, 'total', v_total);
    when 'doodle_guess' then
      v_subtitle := case
        when (v_result ->> 'guessed')::boolean then format('Guessed "%s"', v_result ->> 'word')
        else format('The word was "%s"', v_result ->> 'word')
      end;
      v_payload := v_payload || jsonb_strip_nulls(
        jsonb_build_object(
          'guessed', (v_result ->> 'guessed')::boolean,
          'word', v_result ->> 'word',
          'drawer_id', v_session.created_by
        )
      );
    else
      v_subtitle := case when v_session.winner_user_id is null then 'It ended in a draw' else null end;
      v_payload := v_payload || jsonb_strip_nulls(
        jsonb_build_object(
          'winner_user_id', v_session.winner_user_id,
          'scores', v_session.state -> 'scores',
          'players', v_session.state -> 'players'
        )
      );
  end case;

  insert into public.timeline_items (couple_id, actor_id, type, title, subtitle, payload)
  values (
    v_session.couple_id,
    auth.uid(),
    'game_finished',
    format('Played %s', private.game_display_name(v_session.game_type)),
    left(v_subtitle, 240),
    v_payload
  );
end;
$$;

create or replace function private.enqueue_game_notification(
  p_session public.game_sessions,
  p_recipient_user_id uuid,
  p_notification_type text,
  p_title text,
  p_body text
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  -- Titles and bodies name the game and the partner only; never picks, answers, guesses, or words.
  return private.enqueue_notification(
    target_user_id => p_recipient_user_id,
    target_couple_id => p_session.couple_id,
    notification_type => p_notification_type,
    notification_title => p_title,
    notification_body => p_body,
    notification_data => jsonb_build_object(
      'type', p_notification_type,
      'game_session_id', p_session.id,
      'game_type', p_session.game_type
    ),
    source_table => 'game_sessions',
    source_id => p_session.id,
    dedupe_key => format('%s:%s:%s:%s', p_notification_type, p_session.id, p_recipient_user_id, p_session.move_count),
    requested_at => now()
  );
end;
$$;

revoke all on function private.game_partner_id(uuid, uuid) from public;
revoke all on function private.require_game_pair(uuid) from public;
revoke all on function private.lock_game_session_for_member(uuid, uuid) from public;
revoke all on function private.game_display_name(text) from public;
revoke all on function private.game_emoji(text) from public;
revoke all on function private.clean_game_text(jsonb, integer) from public;
revoke all on function private.game_choice_index(jsonb, integer) from public;
revoke all on function private.clean_this_or_that_questions(jsonb) from public;
revoke all on function private.clean_guess_my_answer_questions(jsonb) from public;
revoke all on function private.clean_game_answer(text, jsonb, jsonb) from public;
revoke all on function private.game_answer_result(text, integer, uuid, jsonb, uuid, jsonb) from public;
revoke all on function private.new_dots_and_boxes_state(uuid, uuid, integer, integer) from public;
revoke all on function private.normalize_doodle_word(text) from public;
revoke all on function private.doodle_guess_matches(text, text) from public;
revoke all on function private.clean_doodle_strokes(jsonb) from public;
revoke all on function private.add_game_timeline_item(uuid) from public;
revoke all on function private.enqueue_game_notification(public.game_sessions, uuid, text, text, text) from public;

-- Starting a round ----------------------------------------------------------------------------

-- Starts This or That, Guess my answer, tic-tac-toe, or dots and boxes. If that game already has a
-- round going, returns it instead, so a double tap or a partner starting at the same moment is
-- harmless. Doodles start with start_doodle_round, once the drawing exists.
create or replace function public.start_game_session(
  p_game_type text,
  p_content jsonb default '{}'::jsonb
)
returns table (
  game_session_id uuid,
  created boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_game_type text := lower(btrim(coalesce(p_game_type, '')));
  v_couple_id uuid;
  v_partner_user_id uuid;
  v_existing_id uuid;
  v_state jsonb;
  v_current_turn_user_id uuid;
  v_session_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  if v_game_type not in ('this_or_that', 'guess_my_answer', 'tic_tac_toe', 'dots_and_boxes') then
    raise exception 'Unsupported game type'
      using errcode = '22023';
  end if;

  select pair.couple_id, pair.partner_user_id
  into v_couple_id, v_partner_user_id
  from private.require_game_pair(v_user_id) as pair;

  perform 1
  from public.couples c
  where c.id = v_couple_id
  for update;

  select gs.id
  into v_existing_id
  from public.game_sessions gs
  where gs.couple_id = v_couple_id
    and gs.game_type = v_game_type
    and gs.status = 'active';

  if v_existing_id is not null then
    return query select v_existing_id, false;
    return;
  end if;

  case v_game_type
    when 'this_or_that' then
      v_state := jsonb_build_object(
        'questions', private.clean_this_or_that_questions(coalesce(p_content, '{}'::jsonb) -> 'questions')
      );
    when 'guess_my_answer' then
      v_state := jsonb_build_object(
        'questions', private.clean_guess_my_answer_questions(coalesce(p_content, '{}'::jsonb) -> 'questions')
      );
    when 'tic_tac_toe' then
      v_state := jsonb_build_object(
        'players', jsonb_build_array(v_user_id, v_partner_user_id),
        'board', (select jsonb_agg(-1) from generate_series(1, 9))
      );
      v_current_turn_user_id := v_user_id;
    else
      v_state := private.new_dots_and_boxes_state(v_user_id, v_partner_user_id, 4, 4);
      v_current_turn_user_id := v_user_id;
  end case;

  insert into public.game_sessions (couple_id, game_type, created_by, current_turn_user_id, state)
  values (v_couple_id, v_game_type, v_user_id, v_current_turn_user_id, v_state)
  returning id into v_session_id;

  return query select v_session_id, true;
end;
$$;

-- Rounds with hidden answers ------------------------------------------------------------------

create or replace function public.submit_game_answer(
  p_game_session_id uuid,
  p_answer jsonb
)
returns table (
  game_session_id uuid,
  status text,
  submitted_count integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.game_sessions%rowtype;
  v_partner_user_id uuid;
  v_questions jsonb;
  v_clean_answer jsonb;
  v_partner_answer jsonb;
  v_result jsonb;
  v_sender_name text;
  v_game_name text;
  v_emoji text;
begin
  v_session := private.lock_game_session_for_member(p_game_session_id, v_user_id);

  if v_session.game_type not in ('this_or_that', 'guess_my_answer') then
    raise exception 'This game is played with moves, not answers'
      using errcode = '22023';
  end if;

  if v_session.status <> 'active' then
    raise exception 'This game has already finished'
      using errcode = '23514';
  end if;

  v_partner_user_id := private.game_partner_id(v_session.couple_id, v_user_id);
  if v_partner_user_id is null then
    raise exception 'Games need both partners in your couple space'
      using errcode = '23514';
  end if;

  if v_user_id = any(v_session.submitted_user_ids) then
    raise exception 'You already played this round'
      using errcode = '23514';
  end if;

  v_questions := v_session.state -> 'questions';
  v_clean_answer := private.clean_game_answer(v_session.game_type, v_questions, coalesce(p_answer, '{}'::jsonb));

  insert into public.game_answers (game_session_id, user_id, answer)
  values (v_session.id, v_user_id, v_clean_answer);

  select ga.answer
  into v_partner_answer
  from public.game_answers ga
  where ga.game_session_id = v_session.id
    and ga.user_id = v_partner_user_id;

  v_sender_name := private.notification_display_name(v_user_id);
  v_game_name := private.game_display_name(v_session.game_type);
  v_emoji := private.game_emoji(v_session.game_type);

  if v_partner_answer is null then
    update public.game_sessions gs
    set submitted_user_ids = array_append(gs.submitted_user_ids, v_user_id),
        move_count = gs.move_count + 1,
        last_move_at = now()
    where gs.id = v_session.id
    returning * into v_session;

    perform private.enqueue_game_notification(
      v_session,
      v_partner_user_id,
      'game_turn',
      format('%s %s played %s', v_emoji, v_sender_name, v_game_name),
      'Your answers reveal together once you''ve played too. No rush.'
    );

    return query select v_session.id, 'active'::text, 1;
    return;
  end if;

  v_result := private.game_answer_result(
    v_session.game_type,
    jsonb_array_length(v_questions),
    v_user_id,
    v_clean_answer,
    v_partner_user_id,
    v_partner_answer
  );

  update public.game_sessions gs
  set submitted_user_ids = array_append(gs.submitted_user_ids, v_user_id),
      status = 'finished',
      finished_at = now(),
      move_count = gs.move_count + 1,
      last_move_at = now(),
      state = gs.state || jsonb_build_object('result', v_result)
  where gs.id = v_session.id
  returning * into v_session;

  perform private.add_game_timeline_item(v_session.id);

  perform private.enqueue_game_notification(
    v_session,
    v_partner_user_id,
    'game_result',
    format('%s %s finished %s', v_emoji, v_sender_name, v_game_name),
    'Both answers are in. See how you two matched.'
  );

  return query select v_session.id, 'finished'::text, 2;
end;
$$;

-- Turn-based boards -----------------------------------------------------------------------------

create or replace function public.play_game_move(
  p_game_session_id uuid,
  p_move jsonb
)
returns table (
  game_session_id uuid,
  status text,
  current_turn_user_id uuid,
  winner_user_id uuid,
  move_count integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.game_sessions%rowtype;
  v_partner_user_id uuid;
  v_state jsonb;
  v_player integer;
  v_status text := 'active';
  v_next_turn_user_id uuid;
  v_winner_user_id uuid;
  v_cell integer;
  v_line integer[];
  v_lines integer[] := array[[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  v_edge text;
  v_index integer;
  v_rows integer;
  v_cols integer;
  v_row integer;
  v_col integer;
  v_candidate_boxes integer[] := '{}'::integer[];
  v_box integer;
  v_completed_boxes integer := 0;
  v_first_score integer;
  v_second_score integer;
  v_was_quiet boolean;
  v_sender_name text;
  v_game_name text;
  v_emoji text;
begin
  v_session := private.lock_game_session_for_member(p_game_session_id, v_user_id);

  if v_session.game_type not in ('tic_tac_toe', 'dots_and_boxes') then
    raise exception 'This game is played with answers, not moves'
      using errcode = '22023';
  end if;

  if v_session.status <> 'active' then
    raise exception 'This game has already finished'
      using errcode = '23514';
  end if;

  v_partner_user_id := private.game_partner_id(v_session.couple_id, v_user_id);
  if v_partner_user_id is null then
    raise exception 'Games need both partners in your couple space'
      using errcode = '23514';
  end if;

  if v_session.current_turn_user_id is distinct from v_user_id then
    raise exception 'It''s not your turn yet'
      using errcode = '23514';
  end if;

  v_state := v_session.state;
  v_player := case
    when v_state -> 'players' ->> 0 = v_user_id::text then 0
    when v_state -> 'players' ->> 1 = v_user_id::text then 1
    else null
  end;

  if v_player is null then
    raise exception 'Game not found'
      using errcode = 'P0002';
  end if;

  if v_session.game_type = 'tic_tac_toe' then
    v_cell := private.game_choice_index(coalesce(p_move, '{}'::jsonb) -> 'cell', 9);
    if v_cell is null then
      raise exception 'That move isn''t on the board'
        using errcode = '22023';
    end if;

    if (v_state -> 'board' ->> v_cell)::integer <> -1 then
      raise exception 'That spot is already taken'
        using errcode = '23514';
    end if;

    v_state := jsonb_set(v_state, array['board', v_cell::text], to_jsonb(v_player));
    v_state := jsonb_set(v_state, '{last_move}', jsonb_build_object('cell', v_cell, 'player', v_player));

    foreach v_line slice 1 in array v_lines loop
      if (v_state -> 'board' ->> v_line[1])::integer = v_player
        and (v_state -> 'board' ->> v_line[2])::integer = v_player
        and (v_state -> 'board' ->> v_line[3])::integer = v_player
      then
        v_winner_user_id := v_user_id;
        v_state := v_state || jsonb_build_object('winning_line', to_jsonb(v_line));
        exit;
      end if;
    end loop;

    if v_winner_user_id is not null or not (v_state -> 'board' @> '[-1]'::jsonb) then
      v_status := 'finished';
    else
      v_next_turn_user_id := v_partner_user_id;
    end if;
  else
    v_rows := (v_state ->> 'rows')::integer;
    v_cols := (v_state ->> 'cols')::integer;
    v_edge := coalesce(p_move, '{}'::jsonb) ->> 'edge';
    v_index := case v_edge
      when 'h' then private.game_choice_index(p_move -> 'index', (v_rows + 1) * v_cols)
      when 'v' then private.game_choice_index(p_move -> 'index', v_rows * (v_cols + 1))
      else null
    end;

    if v_index is null then
      raise exception 'That move isn''t on the board'
        using errcode = '22023';
    end if;

    if (v_state -> v_edge ->> v_index)::integer <> -1 then
      raise exception 'That line is already drawn'
        using errcode = '23514';
    end if;

    v_state := jsonb_set(v_state, array[v_edge, v_index::text], to_jsonb(v_player));

    -- A horizontal line borders the boxes above and below it; a vertical one, left and right.
    if v_edge = 'h' then
      v_row := v_index / v_cols;
      v_col := v_index % v_cols;
      if v_row > 0 then
        v_candidate_boxes := v_candidate_boxes || ((v_row - 1) * v_cols + v_col);
      end if;
      if v_row < v_rows then
        v_candidate_boxes := v_candidate_boxes || (v_row * v_cols + v_col);
      end if;
    else
      v_row := v_index / (v_cols + 1);
      v_col := v_index % (v_cols + 1);
      if v_col > 0 then
        v_candidate_boxes := v_candidate_boxes || (v_row * v_cols + v_col - 1);
      end if;
      if v_col < v_cols then
        v_candidate_boxes := v_candidate_boxes || (v_row * v_cols + v_col);
      end if;
    end if;

    foreach v_box in array v_candidate_boxes loop
      v_row := v_box / v_cols;
      v_col := v_box % v_cols;

      if (v_state -> 'boxes' ->> v_box)::integer = -1
        and (v_state -> 'h' ->> (v_row * v_cols + v_col))::integer <> -1
        and (v_state -> 'h' ->> ((v_row + 1) * v_cols + v_col))::integer <> -1
        and (v_state -> 'v' ->> (v_row * (v_cols + 1) + v_col))::integer <> -1
        and (v_state -> 'v' ->> (v_row * (v_cols + 1) + v_col + 1))::integer <> -1
      then
        v_state := jsonb_set(v_state, array['boxes', v_box::text], to_jsonb(v_player));
        v_completed_boxes := v_completed_boxes + 1;
      end if;
    end loop;

    if v_completed_boxes > 0 then
      v_state := jsonb_set(
        v_state,
        array['scores', v_player::text],
        to_jsonb((v_state -> 'scores' ->> v_player)::integer + v_completed_boxes)
      );
    end if;

    v_state := jsonb_set(
      v_state,
      '{last_move}',
      jsonb_build_object('edge', v_edge, 'index', v_index, 'player', v_player, 'boxes', v_completed_boxes)
    );

    if not (v_state -> 'h' @> '[-1]'::jsonb) and not (v_state -> 'v' @> '[-1]'::jsonb) then
      v_status := 'finished';
      v_first_score := (v_state -> 'scores' ->> 0)::integer;
      v_second_score := (v_state -> 'scores' ->> 1)::integer;
      v_winner_user_id := case
        when v_first_score > v_second_score then (v_state -> 'players' ->> 0)::uuid
        when v_second_score > v_first_score then (v_state -> 'players' ->> 1)::uuid
        else null
      end;
    else
      -- Closing a box earns another line.
      v_next_turn_user_id := case when v_completed_boxes > 0 then v_user_id else v_partner_user_id end;
    end if;
  end if;

  -- While both are playing live, moves land within seconds and a push would only be noise.
  v_was_quiet := v_session.last_move_at is null or v_session.last_move_at < now() - interval '2 minutes';

  update public.game_sessions gs
  set state = v_state,
      status = v_status,
      current_turn_user_id = v_next_turn_user_id,
      winner_user_id = v_winner_user_id,
      move_count = gs.move_count + 1,
      last_move_at = now(),
      finished_at = case when v_status = 'finished' then now() else null end
  where gs.id = v_session.id
  returning * into v_session;

  v_sender_name := private.notification_display_name(v_user_id);
  v_game_name := private.game_display_name(v_session.game_type);
  v_emoji := private.game_emoji(v_session.game_type);

  if v_status = 'finished' then
    perform private.add_game_timeline_item(v_session.id);

    if v_was_quiet then
      perform private.enqueue_game_notification(
        v_session,
        v_partner_user_id,
        'game_result',
        case
          when v_winner_user_id is null then format('%s Your %s game ended in a draw', v_emoji, v_game_name)
          when v_winner_user_id = v_partner_user_id then format('%s You won %s!', v_emoji, v_game_name)
          else format('%s %s won this round of %s', v_emoji, v_sender_name, v_game_name)
        end,
        'Play again whenever you like.'
      );
    end if;
  elsif v_was_quiet and v_next_turn_user_id = v_partner_user_id then
    perform private.enqueue_game_notification(
      v_session,
      v_partner_user_id,
      'game_turn',
      case v_session.game_type
        when 'tic_tac_toe' then format('%s %s made a move', v_emoji, v_sender_name)
        else format('%s %s drew a line', v_emoji, v_sender_name)
      end,
      format('Your turn in %s, whenever you''re ready.', v_game_name)
    );
  end if;

  return query
  select v_session.id, v_status, v_next_turn_user_id, v_winner_user_id, v_session.move_count;
end;
$$;

-- Doodle and guess ------------------------------------------------------------------------------

create or replace function public.start_doodle_round(
  p_word text,
  p_strokes jsonb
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
      'max_guesses', 3
    ),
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
    'Can you guess what it is? You get three tries.'
  );

  return query select v_session.id;
end;
$$;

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

  if char_length(v_guess) = 0 then
    raise exception 'Type a guess first'
      using errcode = '22023';
  end if;

  if char_length(v_guess) > 40 then
    raise exception 'Keep your guess short'
      using errcode = '22001';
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

  v_is_correct := private.doodle_guess_matches(v_guess, v_word);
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

-- Ending a round early --------------------------------------------------------------------------

-- Either partner can end a round that's still going. Hidden answers stay hidden.
create or replace function public.cancel_game_session(
  p_game_session_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.game_sessions%rowtype;
begin
  v_session := private.lock_game_session_for_member(p_game_session_id, v_user_id);

  if v_session.status <> 'active' then
    return v_session.id;
  end if;

  update public.game_sessions gs
  set status = 'cancelled',
      current_turn_user_id = null,
      finished_at = now()
  where gs.id = v_session.id;

  update public.notification_queue nq
  set status = 'skipped',
      skipped_at = now(),
      failure_code = 'source_cancelled',
      updated_at = now()
  where nq.source_table = 'game_sessions'
    and nq.source_id = v_session.id
    and nq.status = 'pending';

  return v_session.id;
end;
$$;

-- Tap together ----------------------------------------------------------------------------------

-- Asks the partner to open Tap together. It only makes sense right now, so during their quiet
-- hours it's skipped instead of delivered in the morning. At most once every ten minutes.
create or replace function public.invite_partner_to_tap_together()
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
    notification_title => format('🫶 %s is holding on for you', private.notification_display_name(v_user_id)),
    notification_body => 'Open Tap together and hold the screen at the same time.',
    notification_data => jsonb_build_object('type', 'game_invite', 'game_type', 'tap_together'),
    source_table => 'couples',
    source_id => v_couple_id,
    dedupe_key => format('tap_together_invite:%s:%s', v_user_id, floor(extract(epoch from now()) / 600)::bigint),
    requested_at => now()
  );

  return case when v_notification_id is null then 'already_invited' else 'sent' end;
end;
$$;

-- Both phones report the moment they bloom; the first report makes the timeline moment and later
-- ones within half an hour only lengthen it.
create or replace function public.record_tap_together(
  p_held_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_couple_id uuid;
  v_held_seconds integer;
  v_recent_item_id uuid;
begin
  if p_held_seconds is null or p_held_seconds < 1 then
    raise exception 'Hold on a little longer'
      using errcode = '22023';
  end if;

  v_held_seconds := least(p_held_seconds, 3600);

  select pair.couple_id
  into v_couple_id
  from private.require_game_pair(v_user_id) as pair;

  perform 1
  from public.couples c
  where c.id = v_couple_id
  for update;

  select ti.id
  into v_recent_item_id
  from public.timeline_items ti
  where ti.couple_id = v_couple_id
    and ti.type = 'tap_together'
    and ti.created_at > now() - interval '30 minutes'
  order by ti.created_at desc
  limit 1;

  if v_recent_item_id is not null then
    update public.timeline_items ti
    set payload = jsonb_set(
      ti.payload,
      '{held_seconds}',
      to_jsonb(greatest(coalesce((ti.payload ->> 'held_seconds')::integer, 0), v_held_seconds))
    )
    where ti.id = v_recent_item_id;

    return false;
  end if;

  insert into public.timeline_items (couple_id, actor_id, type, title, payload)
  values (
    v_couple_id,
    v_user_id,
    'tap_together',
    'Held on together',
    jsonb_build_object('held_seconds', v_held_seconds)
  );

  return true;
end;
$$;

revoke all on function public.start_game_session(text, jsonb) from public, anon;
revoke all on function public.submit_game_answer(uuid, jsonb) from public, anon;
revoke all on function public.play_game_move(uuid, jsonb) from public, anon;
revoke all on function public.start_doodle_round(text, jsonb) from public, anon;
revoke all on function public.submit_doodle_guess(uuid, text) from public, anon;
revoke all on function public.cancel_game_session(uuid) from public, anon;
revoke all on function public.invite_partner_to_tap_together() from public, anon;
revoke all on function public.record_tap_together(integer) from public, anon;

grant execute on function public.start_game_session(text, jsonb) to authenticated;
grant execute on function public.submit_game_answer(uuid, jsonb) to authenticated;
grant execute on function public.play_game_move(uuid, jsonb) to authenticated;
grant execute on function public.start_doodle_round(text, jsonb) to authenticated;
grant execute on function public.submit_doodle_guess(uuid, text) to authenticated;
grant execute on function public.cancel_game_session(uuid) to authenticated;
grant execute on function public.invite_partner_to_tap_together() to authenticated;
grant execute on function public.record_tap_together(integer) to authenticated;

-- History ---------------------------------------------------------------------------------------

-- Finished and ended rounds follow the timeline's retention; a round nobody has touched in 30
-- days is cleared too.
create or replace function public.prune_couple_history(
  p_previous_rituals_to_keep integer default 5,
  p_timeline_days_to_keep integer default 7
)
returns table (
  deleted_rituals integer,
  deleted_timeline_items integer,
  deleted_media integer,
  queued_files integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'utc')::date;
  v_ritual_ids uuid[];
  v_media_ids uuid[];
  v_deleted_rituals integer;
  v_deleted_timeline_items integer;
  v_deleted_media integer;
  v_queued_files integer;
begin
  if p_previous_rituals_to_keep is null or p_previous_rituals_to_keep < 0
    or p_timeline_days_to_keep is null or p_timeline_days_to_keep < 1
  then
    raise exception 'Invalid retention settings'
      using errcode = '22023';
  end if;

  select coalesce(array_agg(ranked.id), '{}'::uuid[])
  into v_ritual_ids
  from (
    select
      cr.id,
      row_number() over (
        partition by cr.couple_id
        order by cr.scheduled_for desc, cr.created_at desc
      ) as previous_rank
    from public.couple_rituals cr
    where cr.scheduled_for < v_today
  ) as ranked
  where ranked.previous_rank > p_previous_rituals_to_keep;

  -- Media from those rituals, plus uploads that never made it into an answer or capsule.
  select coalesce(array_agg(ma.id), '{}'::uuid[])
  into v_media_ids
  from public.media_assets ma
  where exists (
      select 1
      from public.ritual_completions rc
      where rc.couple_ritual_id = any(v_ritual_ids)
        and (rc.id = ma.ritual_completion_id or rc.media_asset_id = ma.id)
    )
    or (
      ma.created_at < now() - interval '1 day'
      and ma.ritual_completion_id is null
      and ma.memory_capsule_id is null
      and (
        ma.upload_status in ('pending', 'failed')
        or ma.purpose in ('ritual_completion', 'memory_capsule_content')
      )
      and not exists (
        select 1
        from public.ritual_completions rc
        where rc.media_asset_id = ma.id
      )
      and not exists (
        select 1
        from public.memory_capsule_contents mcc
        where mcc.media_asset_id = ma.id
      )
    );

  insert into private.storage_cleanup_queue (storage_path)
  select ma.storage_path
  from public.media_assets ma
  where ma.id = any(v_media_ids)
  on conflict (storage_path) do nothing;
  get diagnostics v_queued_files = row_count;

  delete from public.media_assets ma
  where ma.id = any(v_media_ids);
  get diagnostics v_deleted_media = row_count;

  delete from public.timeline_items ti
  where ti.created_at < now() - make_interval(days => p_timeline_days_to_keep)
    or ti.payload ->> 'couple_ritual_id' = any(v_ritual_ids::text[]);
  get diagnostics v_deleted_timeline_items = row_count;

  delete from public.couple_rituals cr
  where cr.id = any(v_ritual_ids);
  get diagnostics v_deleted_rituals = row_count;

  delete from public.game_sessions gs
  where (gs.status <> 'active' and gs.finished_at < now() - make_interval(days => p_timeline_days_to_keep))
    or (gs.status = 'active' and gs.updated_at < now() - interval '30 days');

  return query
  select v_deleted_rituals, v_deleted_timeline_items, v_deleted_media, v_queued_files;
end;
$$;

revoke all on function public.prune_couple_history(integer, integer) from public, anon, authenticated;
grant execute on function public.prune_couple_history(integer, integer) to service_role;
