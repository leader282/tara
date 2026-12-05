-- Six more games. Connect Four and Memory match are turn-based boards (play_game_move). Two truths
-- and a lie and Petals are "one sets it, the other guesses" rounds, like doodles. Heart to heart and
-- Finish my sentence are "both answer, then reveal" rounds, like Guess my answer.
--
-- Tic-tac-toe and This or That stay valid types so old rounds keep opening; the app no longer
-- offers them.

alter table public.game_sessions
  drop constraint if exists game_sessions_type_check;

alter table public.game_sessions
  add constraint game_sessions_type_check
  check (
    game_type in (
      'this_or_that',
      'guess_my_answer',
      'doodle_guess',
      'tic_tac_toe',
      'dots_and_boxes',
      'connect_four',
      'memory_match',
      'two_truths',
      'petals',
      'heart_to_heart',
      'finish_sentence'
    )
  );

-- Things neither partner may see while a round is going, such as where the Memory match pairs are.
-- The private schema isn't exposed over the API, and nothing is granted on this table.
create table private.game_secrets (
  game_session_id uuid primary key references public.game_sessions(id) on delete cascade,
  secret jsonb not null,
  created_at timestamptz not null default now(),
  constraint game_secrets_secret_object_check
    check (jsonb_typeof(secret) = 'object')
);

alter table private.game_secrets enable row level security;
revoke all on table private.game_secrets from public, anon, authenticated;

-- Names and emoji -------------------------------------------------------------------------------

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
    when 'connect_four' then 'Connect Four'
    when 'memory_match' then 'Memory match'
    when 'two_truths' then 'Two truths and a lie'
    when 'petals' then 'Petals'
    when 'heart_to_heart' then 'Heart to heart'
    when 'finish_sentence' then 'Finish my sentence'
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
    when 'connect_four' then '🔴'
    when 'memory_match' then '🃏'
    when 'two_truths' then '🤥'
    when 'petals' then '🌸'
    when 'heart_to_heart' then '💞'
    when 'finish_sentence' then '✍️'
    else '🎲'
  end;
$$;

-- Content checks --------------------------------------------------------------------------------

-- Heart to heart and Finish my sentence rounds: 3 to 5 prompts, each just an id and a line of text.
create or replace function private.clean_prompt_questions(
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
begin
  if jsonb_typeof(p_questions) is distinct from 'array'
    or jsonb_array_length(p_questions) not between 3 and 5
  then
    raise exception 'Each round needs between 3 and 5 questions'
      using errcode = '22023';
  end if;

  for v_question in
    select q.value
    from jsonb_array_elements(p_questions) as q
  loop
    v_id := private.clean_game_text(v_question -> 'id', 40);
    v_prompt := private.clean_game_text(v_question -> 'prompt', 160);

    if v_id is null or v_prompt is null then
      raise exception 'Game questions are not valid'
        using errcode = '22023';
    end if;

    v_clean := v_clean || jsonb_build_array(jsonb_build_object('id', v_id, 'prompt', v_prompt));
  end loop;

  return v_clean;
end;
$$;

-- A list of free-text answers, one per question, each within max_length.
create or replace function private.clean_text_answers(
  p_answers jsonb,
  p_question_count integer,
  p_max_length integer
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_clean jsonb := '[]'::jsonb;
  v_text text;
begin
  if jsonb_typeof(p_answers) is distinct from 'array'
    or jsonb_array_length(p_answers) <> p_question_count
  then
    raise exception 'Answer every question before sending'
      using errcode = '22023';
  end if;

  for v_index in 0 .. p_question_count - 1 loop
    v_text := private.clean_game_text(p_answers -> v_index, p_max_length);
    if v_text is null then
      raise exception 'Answer every question before sending'
        using errcode = '22023';
    end if;
    v_clean := v_clean || to_jsonb(v_text);
  end loop;

  return v_clean;
end;
$$;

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

  if p_game_type = 'heart_to_heart' then
    return jsonb_build_object(
      'answers', private.clean_text_answers(p_answer -> 'answers', v_question_count, 400)
    );
  end if;

  if p_game_type = 'finish_sentence' then
    return jsonb_build_object(
      'mine', private.clean_text_answers(p_answer -> 'mine', v_question_count, 120),
      'guesses', private.clean_text_answers(p_answer -> 'guesses', v_question_count, 120)
    );
  end if;

  raise exception 'This game is played with moves, not answers'
    using errcode = '22023';
end;
$$;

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

  -- Free-text rounds have nothing to score until partners rate each other's guesses.
  if p_game_type in ('heart_to_heart', 'finish_sentence') then
    return jsonb_build_object('total', p_question_count);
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

-- Petals: the word with every unguessed letter as "_"; spaces, hyphens, and apostrophes show.
create or replace function private.petals_pattern(
  p_word text,
  p_letters jsonb
)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    string_agg(
      case
        when ch.value !~ '[a-z]' then ch.value
        when coalesce(p_letters, '[]'::jsonb) ? ch.value then ch.value
        else '_'
      end,
      ''
      order by ch.ordinality
    ),
    ''
  )
  from regexp_split_to_table(p_word, '') with ordinality as ch(value, ordinality);
$$;

-- Memory match: eight pairs drawn from a pool, shuffled.
create or replace function private.new_memory_layout()
returns jsonb
language sql
volatile
set search_path = ''
as $$
  with symbols as (
    select symbol
    from unnest(array[
      '💗', '🌹', '🌙', '⭐', '🍓', '🧸', '🎈', '🌻', '🍰', '🐶', '🐱', '🦋',
      '🌈', '🎵', '☕', '🍕', '🌊', '🔥', '🍀', '💌', '🎁', '🌸', '🐧', '🍩'
    ]) as symbol
    order by random()
    limit 8
  ),
  cards as (
    select symbol from symbols
    union all
    select symbol from symbols
  )
  select jsonb_build_object('cards', jsonb_agg(symbol order by random()))
  from cards;
$$;

-- Timeline --------------------------------------------------------------------------------------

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
    when 'petals' then
      v_subtitle := case
        when (v_result ->> 'guessed')::boolean then format('Saved the flower with "%s"', v_result ->> 'word')
        else format('The word was "%s"', v_result ->> 'word')
      end;
      v_payload := v_payload || jsonb_strip_nulls(
        jsonb_build_object(
          'guessed', (v_result ->> 'guessed')::boolean,
          'word', v_result ->> 'word',
          'author_id', v_session.created_by
        )
      );
    when 'two_truths' then
      v_subtitle := case
        when (v_result ->> 'guessed')::boolean then 'Spotted the lie'
        else 'The lie slipped past'
      end;
      v_payload := v_payload || jsonb_strip_nulls(
        jsonb_build_object(
          'guessed', (v_result ->> 'guessed')::boolean,
          'author_id', v_session.created_by
        )
      );
    when 'heart_to_heart' then
      v_total := coalesce((v_result ->> 'total')::integer, 0);
      v_subtitle := format('Answered %s questions together', v_total);
      v_payload := v_payload || jsonb_strip_nulls(
        jsonb_build_object('total', v_total, 'level', v_session.state ->> 'level')
      );
    when 'finish_sentence' then
      v_total := coalesce((v_result ->> 'total')::integer, 0);
      v_subtitle := format('Finished %s sentences for each other', v_total);
      v_payload := v_payload || jsonb_build_object('total', v_total);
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

-- Starting a round ------------------------------------------------------------------------------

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
  v_content jsonb := coalesce(p_content, '{}'::jsonb);
  v_couple_id uuid;
  v_partner_user_id uuid;
  v_existing_id uuid;
  v_state jsonb;
  v_current_turn_user_id uuid;
  v_session_id uuid;
  v_level text;
begin
  if v_user_id is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  if v_game_type not in (
    'this_or_that',
    'guess_my_answer',
    'tic_tac_toe',
    'dots_and_boxes',
    'connect_four',
    'memory_match',
    'heart_to_heart',
    'finish_sentence'
  ) then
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
        'questions', private.clean_this_or_that_questions(v_content -> 'questions')
      );
    when 'guess_my_answer' then
      v_state := jsonb_build_object(
        'questions', private.clean_guess_my_answer_questions(v_content -> 'questions')
      );
    when 'heart_to_heart' then
      v_level := lower(btrim(coalesce(v_content ->> 'level', '')));
      if v_level not in ('light', 'deep', 'spicy') then
        raise exception 'Game questions are not valid'
          using errcode = '22023';
      end if;
      v_state := jsonb_build_object(
        'level', v_level,
        'questions', private.clean_prompt_questions(v_content -> 'questions')
      );
    when 'finish_sentence' then
      v_state := jsonb_build_object(
        'questions', private.clean_prompt_questions(v_content -> 'questions'),
        'ratings', '{}'::jsonb
      );
    when 'tic_tac_toe' then
      v_state := jsonb_build_object(
        'players', jsonb_build_array(v_user_id, v_partner_user_id),
        'board', (select jsonb_agg(-1) from generate_series(1, 9))
      );
      v_current_turn_user_id := v_user_id;
    when 'connect_four' then
      v_state := jsonb_build_object(
        'players', jsonb_build_array(v_user_id, v_partner_user_id),
        'rows', 6,
        'cols', 7,
        'board', (select jsonb_agg(-1) from generate_series(1, 42))
      );
      v_current_turn_user_id := v_user_id;
    when 'memory_match' then
      v_state := jsonb_build_object(
        'players', jsonb_build_array(v_user_id, v_partner_user_id),
        'cards', (select jsonb_agg(null::text) from generate_series(1, 16)),
        'matched', (select jsonb_agg(-1) from generate_series(1, 16)),
        'scores', jsonb_build_array(0, 0)
      );
      v_current_turn_user_id := v_user_id;
    else
      v_state := private.new_dots_and_boxes_state(v_user_id, v_partner_user_id, 4, 4);
      v_current_turn_user_id := v_user_id;
  end case;

  insert into public.game_sessions (couple_id, game_type, created_by, current_turn_user_id, state)
  values (v_couple_id, v_game_type, v_user_id, v_current_turn_user_id, v_state)
  returning id into v_session_id;

  if v_game_type = 'memory_match' then
    insert into private.game_secrets (game_session_id, secret)
    values (v_session_id, private.new_memory_layout());
  end if;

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

  if v_session.game_type not in ('this_or_that', 'guess_my_answer', 'heart_to_heart', 'finish_sentence') then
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
    case v_session.game_type
      when 'heart_to_heart' then 'Both answers are in. Read them together.'
      when 'finish_sentence' then 'Both are in. See how well you finished each other''s sentences.'
      else 'Both answers are in. See how you two matched.'
    end
  );

  return query select v_session.id, 'finished'::text, 2;
end;
$$;

-- After a Finish my sentence round, each partner scores the other's guesses about them:
-- 0 not quite, 1 close, 2 nailed it. Once each.
create or replace function public.rate_finish_sentence(
  p_game_session_id uuid,
  p_ratings jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.game_sessions%rowtype;
  v_partner_user_id uuid;
  v_question_count integer;
  v_clean jsonb := '[]'::jsonb;
  v_rating integer;
begin
  v_session := private.lock_game_session_for_member(p_game_session_id, v_user_id);

  if v_session.game_type <> 'finish_sentence' then
    raise exception 'Game not found'
      using errcode = 'P0002';
  end if;

  if v_session.status <> 'finished' then
    raise exception 'Answer every question before sending'
      using errcode = '23514';
  end if;

  if coalesce(v_session.state -> 'ratings', '{}'::jsonb) ? v_user_id::text then
    raise exception 'You already played this round'
      using errcode = '23514';
  end if;

  v_question_count := jsonb_array_length(v_session.state -> 'questions');

  if jsonb_typeof(p_ratings) is distinct from 'array' or jsonb_array_length(p_ratings) <> v_question_count then
    raise exception 'Answer every question before sending'
      using errcode = '22023';
  end if;

  for v_index in 0 .. v_question_count - 1 loop
    v_rating := private.game_choice_index(p_ratings -> v_index, 3);
    if v_rating is null then
      raise exception 'Answer every question before sending'
        using errcode = '22023';
    end if;
    v_clean := v_clean || to_jsonb(v_rating);
  end loop;

  update public.game_sessions gs
  set state = jsonb_set(
        gs.state,
        '{ratings}',
        coalesce(gs.state -> 'ratings', '{}'::jsonb) || jsonb_build_object(v_user_id::text, v_clean)
      ),
      move_count = gs.move_count + 1
  where gs.id = v_session.id
  returning * into v_session;

  v_partner_user_id := private.game_partner_id(v_session.couple_id, v_user_id);
  if v_partner_user_id is not null then
    perform private.enqueue_game_notification(
      v_session,
      v_partner_user_id,
      'game_result',
      format('✍️ %s scored your guesses', private.notification_display_name(v_user_id)),
      'See how well you know them.'
    );
  end if;

  return v_session.state -> 'ratings';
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
  -- Connect Four
  v_directions integer[] := array[[0, 1], [1, 0], [1, 1], [1, -1]];
  v_direction integer[];
  v_run integer[];
  v_step integer;
  v_r integer;
  v_c integer;
  -- Memory match
  v_card integer;
  v_symbol text;
  v_face_up jsonb;
  v_first_card integer;
  v_first_symbol text;
  v_secret jsonb;
  v_is_match boolean;
  v_turn_passes boolean := true;
begin
  v_session := private.lock_game_session_for_member(p_game_session_id, v_user_id);

  if v_session.game_type not in ('tic_tac_toe', 'dots_and_boxes', 'connect_four', 'memory_match') then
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

  -- While both are playing live, moves land within seconds and a push would only be noise.
  v_was_quiet := v_session.last_move_at is null or v_session.last_move_at < now() - interval '2 minutes';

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
  elsif v_session.game_type = 'connect_four' then
    v_rows := (v_state ->> 'rows')::integer;
    v_cols := (v_state ->> 'cols')::integer;
    v_col := private.game_choice_index(coalesce(p_move, '{}'::jsonb) -> 'col', v_cols);
    if v_col is null then
      raise exception 'That move isn''t on the board'
        using errcode = '22023';
    end if;

    -- Pieces fall to the lowest open row; row 0 is the top.
    v_cell := null;
    for v_drop_row in reverse v_rows - 1 .. 0 loop
      if (v_state -> 'board' ->> (v_drop_row * v_cols + v_col))::integer = -1 then
        v_cell := v_drop_row * v_cols + v_col;
        v_row := v_drop_row;
        exit;
      end if;
    end loop;

    if v_cell is null then
      raise exception 'That column is already taken to the top'
        using errcode = '23514';
    end if;

    v_state := jsonb_set(v_state, array['board', v_cell::text], to_jsonb(v_player));
    v_state := jsonb_set(
      v_state,
      '{last_move}',
      jsonb_build_object('cell', v_cell, 'col', v_col, 'player', v_player)
    );

    foreach v_direction slice 1 in array v_directions loop
      v_run := array[v_cell];
      foreach v_step in array array[1, -1] loop
        v_r := v_row + v_direction[1] * v_step;
        v_c := v_col + v_direction[2] * v_step;
        while v_r between 0 and v_rows - 1
          and v_c between 0 and v_cols - 1
          and (v_state -> 'board' ->> (v_r * v_cols + v_c))::integer = v_player
        loop
          v_run := v_run || (v_r * v_cols + v_c);
          v_r := v_r + v_direction[1] * v_step;
          v_c := v_c + v_direction[2] * v_step;
        end loop;
      end loop;

      if cardinality(v_run) >= 4 then
        v_winner_user_id := v_user_id;
        v_state := v_state || jsonb_build_object(
          'winning_line',
          (select jsonb_agg(cell order by cell) from unnest(v_run) as cell)
        );
        exit;
      end if;
    end loop;

    if v_winner_user_id is not null or not (v_state -> 'board' @> '[-1]'::jsonb) then
      v_status := 'finished';
    else
      v_next_turn_user_id := v_partner_user_id;
    end if;
  elsif v_session.game_type = 'memory_match' then
    v_card := private.game_choice_index(
      coalesce(p_move, '{}'::jsonb) -> 'card',
      jsonb_array_length(v_state -> 'matched')
    );
    if v_card is null then
      raise exception 'That move isn''t on the board'
        using errcode = '22023';
    end if;

    if (v_state -> 'matched' ->> v_card)::integer <> -1 then
      raise exception 'That card is already taken'
        using errcode = '23514';
    end if;

    v_face_up := v_state -> 'face_up';
    if jsonb_typeof(v_face_up) = 'object' and (v_face_up ->> 'card')::integer = v_card then
      raise exception 'That card is already taken'
        using errcode = '23514';
    end if;

    select gsec.secret
    into v_secret
    from private.game_secrets gsec
    where gsec.game_session_id = v_session.id;

    if v_secret is null then
      raise exception 'Game not found'
        using errcode = 'P0002';
    end if;

    v_symbol := v_secret -> 'cards' ->> v_card;

    if jsonb_typeof(v_face_up) is distinct from 'object' then
      -- First card of the turn: show it and keep playing. Remember whether the partner was away,
      -- so the turn's end can decide on a notification.
      v_state := v_state || jsonb_build_object(
        'face_up',
        jsonb_build_object('card', v_card, 'symbol', v_symbol, 'quiet', v_was_quiet)
      );
      v_next_turn_user_id := v_user_id;
      v_turn_passes := false;
    else
      v_first_card := (v_face_up ->> 'card')::integer;
      v_first_symbol := v_face_up ->> 'symbol';
      v_was_quiet := coalesce((v_face_up ->> 'quiet')::boolean, v_was_quiet);
      v_is_match := v_first_symbol = v_symbol;

      if v_is_match then
        v_state := jsonb_set(v_state, array['matched', v_first_card::text], to_jsonb(v_player));
        v_state := jsonb_set(v_state, array['matched', v_card::text], to_jsonb(v_player));
        v_state := jsonb_set(v_state, array['cards', v_first_card::text], to_jsonb(v_symbol));
        v_state := jsonb_set(v_state, array['cards', v_card::text], to_jsonb(v_symbol));
        v_state := jsonb_set(
          v_state,
          array['scores', v_player::text],
          to_jsonb((v_state -> 'scores' ->> v_player)::integer + 1)
        );
      end if;

      v_state := (v_state - 'face_up') || jsonb_build_object(
        'last_turn',
        jsonb_build_object(
          'cards', jsonb_build_array(v_first_card, v_card),
          'symbols', jsonb_build_array(v_first_symbol, v_symbol),
          'matched', v_is_match,
          'player', v_player
        )
      );

      if not (v_state -> 'matched' @> '[-1]'::jsonb) then
        v_status := 'finished';
        v_first_score := (v_state -> 'scores' ->> 0)::integer;
        v_second_score := (v_state -> 'scores' ->> 1)::integer;
        v_winner_user_id := case
          when v_first_score > v_second_score then (v_state -> 'players' ->> 0)::uuid
          when v_second_score > v_first_score then (v_state -> 'players' ->> 1)::uuid
          else null
        end;
      else
        -- A match earns another turn.
        v_next_turn_user_id := case when v_is_match then v_user_id else v_partner_user_id end;
      end if;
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
  elsif v_turn_passes and v_was_quiet and v_next_turn_user_id = v_partner_user_id then
    perform private.enqueue_game_notification(
      v_session,
      v_partner_user_id,
      'game_turn',
      case v_session.game_type
        when 'tic_tac_toe' then format('%s %s made a move', v_emoji, v_sender_name)
        when 'connect_four' then format('%s %s dropped a piece', v_emoji, v_sender_name)
        when 'memory_match' then format('%s %s flipped two cards', v_emoji, v_sender_name)
        else format('%s %s drew a line', v_emoji, v_sender_name)
      end,
      format('Your turn in %s, whenever you''re ready.', v_game_name)
    );
  end if;

  return query
  select v_session.id, v_status, v_next_turn_user_id, v_winner_user_id, v_session.move_count;
end;
$$;

-- One sets it, the other guesses ----------------------------------------------------------------

-- Starts Two truths and a lie or Petals. The secret part (which statement is the lie, the word)
-- stays in the setter's answer row until the round is over.
create or replace function public.start_secret_round(
  p_game_type text,
  p_content jsonb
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
  v_game_type text := lower(btrim(coalesce(p_game_type, '')));
  v_content jsonb := coalesce(p_content, '{}'::jsonb);
  v_couple_id uuid;
  v_partner_user_id uuid;
  v_state jsonb;
  v_answer jsonb;
  v_statements jsonb := '[]'::jsonb;
  v_statement text;
  v_lie integer;
  v_word text;
  v_hint text;
  v_session public.game_sessions%rowtype;
  v_invite_title text;
  v_invite_body text;
begin
  if v_user_id is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  if v_game_type = 'two_truths' then
    if jsonb_typeof(v_content -> 'statements') is distinct from 'array'
      or jsonb_array_length(v_content -> 'statements') <> 3
    then
      raise exception 'Write three statements first'
        using errcode = '22023';
    end if;

    for v_index in 0 .. 2 loop
      v_statement := private.clean_game_text(v_content -> 'statements' -> v_index, 140);
      if v_statement is null then
        raise exception 'Write three statements first'
          using errcode = '22023';
      end if;
      v_statements := v_statements || to_jsonb(v_statement);
    end loop;

    v_lie := private.game_choice_index(v_content -> 'lie', 3);
    if v_lie is null then
      raise exception 'Choose which one is the lie'
        using errcode = '22023';
    end if;

    v_state := jsonb_build_object('statements', v_statements);
    v_answer := jsonb_build_object('lie', v_lie);
  elsif v_game_type = 'petals' then
    v_word := lower(regexp_replace(btrim(coalesce(v_content ->> 'word', '')), '\s+', ' ', 'g'));
    if char_length(v_word) not between 2 and 24
      or v_word !~ '^[a-z][a-z ''-]*[a-z]$'
      or char_length(regexp_replace(v_word, '[^a-z]', '', 'g')) < 2
    then
      raise exception 'Pick a word with letters only'
        using errcode = '22023';
    end if;

    v_hint := private.clean_game_text(v_content -> 'hint', 40);

    v_state := jsonb_strip_nulls(
      jsonb_build_object(
        'pattern', private.petals_pattern(v_word, '[]'::jsonb),
        'hint', v_hint,
        'letters', '[]'::jsonb,
        'misses', 0,
        'max_misses', 6,
        'attempts', '[]'::jsonb
      )
    );
    v_answer := jsonb_build_object('word', v_word);
  else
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

  if exists (
    select 1
    from public.game_sessions gs
    where gs.couple_id = v_couple_id
      and gs.game_type = v_game_type
      and gs.status = 'active'
  ) then
    raise exception 'A round is already waiting to be guessed'
      using errcode = '23514';
  end if;

  insert into public.game_sessions (couple_id, game_type, created_by, current_turn_user_id, state, last_move_at)
  values (v_couple_id, v_game_type, v_user_id, v_partner_user_id, v_state, now())
  returning * into v_session;

  insert into public.game_answers (game_session_id, user_id, answer)
  values (v_session.id, v_user_id, v_answer);

  if v_game_type = 'two_truths' then
    v_invite_title := format('🤥 %s told you three things', private.notification_display_name(v_user_id));
    v_invite_body := 'Two are true. Can you spot the lie?';
  else
    v_invite_title := format('🌸 %s planted a secret word', private.notification_display_name(v_user_id));
    v_invite_body := 'Guess it letter by letter before the petals fall.';
  end if;

  perform private.enqueue_game_notification(v_session, v_partner_user_id, 'game_invite', v_invite_title, v_invite_body);

  return query select v_session.id;
end;
$$;

-- Two truths and a lie takes {"index": n}. Petals takes {"letter": "a"} or {"word": "..."}; a miss
-- or a wrong word costs a petal.
create or replace function public.submit_secret_guess(
  p_game_session_id uuid,
  p_guess jsonb
)
returns table (
  game_session_id uuid,
  status text,
  is_correct boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_session public.game_sessions%rowtype;
  v_guess jsonb := coalesce(p_guess, '{}'::jsonb);
  v_answer jsonb;
  v_state jsonb;
  v_status text := 'active';
  v_is_correct boolean := false;
  v_guessed boolean := false;
  v_index integer;
  v_letter text;
  v_word_guess text;
  v_word text;
  v_misses integer;
  v_sender_name text;
  v_title text;
  v_body text;
begin
  v_session := private.lock_game_session_for_member(p_game_session_id, v_user_id);

  if v_session.game_type not in ('two_truths', 'petals') then
    raise exception 'Game not found'
      using errcode = 'P0002';
  end if;

  if v_session.status <> 'active' then
    raise exception 'This game has already finished'
      using errcode = '23514';
  end if;

  if v_session.created_by = v_user_id then
    raise exception 'Only your partner can guess this one'
      using errcode = '42501';
  end if;

  select ga.answer
  into v_answer
  from public.game_answers ga
  where ga.game_session_id = v_session.id
    and ga.user_id = v_session.created_by;

  if v_answer is null then
    raise exception 'Game not found'
      using errcode = 'P0002';
  end if;

  v_state := v_session.state;

  if v_session.game_type = 'two_truths' then
    v_index := private.game_choice_index(v_guess -> 'index', 3);
    if v_index is null then
      raise exception 'Type a guess first'
        using errcode = '22023';
    end if;

    v_is_correct := v_index = (v_answer ->> 'lie')::integer;
    v_guessed := v_is_correct;
    v_status := 'finished';
    v_state := v_state || jsonb_build_object(
      'guess', v_index,
      'result', jsonb_build_object('guessed', v_is_correct, 'lie', (v_answer ->> 'lie')::integer)
    );
  else
    v_word := v_answer ->> 'word';
    v_misses := coalesce((v_state ->> 'misses')::integer, 0);

    if v_guess ? 'letter' then
      v_letter := lower(btrim(coalesce(v_guess ->> 'letter', '')));
      if v_letter !~ '^[a-z]$' then
        raise exception 'Type a guess first'
          using errcode = '22023';
      end if;
      if coalesce(v_state -> 'letters', '[]'::jsonb) ? v_letter then
        raise exception 'That letter is already taken'
          using errcode = '23514';
      end if;

      v_state := jsonb_set(v_state, '{letters}', coalesce(v_state -> 'letters', '[]'::jsonb) || to_jsonb(v_letter));
      v_is_correct := position(v_letter in v_word) > 0;
      if not v_is_correct then
        v_misses := v_misses + 1;
      end if;
    else
      v_word_guess := lower(regexp_replace(btrim(coalesce(v_guess ->> 'word', '')), '\s+', ' ', 'g'));
      if char_length(v_word_guess) = 0 then
        raise exception 'Type a guess first'
          using errcode = '22023';
      end if;
      if char_length(v_word_guess) > 40 then
        raise exception 'Keep your guess short'
          using errcode = '22001';
      end if;

      v_is_correct := regexp_replace(v_word_guess, '[^a-z]', '', 'g') = regexp_replace(v_word, '[^a-z]', '', 'g');
      v_state := jsonb_set(v_state, '{attempts}', coalesce(v_state -> 'attempts', '[]'::jsonb) || to_jsonb(v_word_guess));
      if v_is_correct then
        -- Solving reveals every letter.
        v_state := jsonb_set(
          v_state,
          '{letters}',
          (
            select coalesce(jsonb_agg(distinct ch), '[]'::jsonb)
            from regexp_split_to_table(regexp_replace(v_word, '[^a-z]', '', 'g'), '') as ch
          ) || coalesce(v_state -> 'letters', '[]'::jsonb)
        );
      else
        v_misses := v_misses + 1;
      end if;
    end if;

    v_state := v_state || jsonb_build_object(
      'misses', v_misses,
      'pattern', private.petals_pattern(v_word, v_state -> 'letters')
    );

    v_guessed := position('_' in v_state ->> 'pattern') = 0;
    if v_guessed or v_misses >= coalesce((v_state ->> 'max_misses')::integer, 6) then
      v_status := 'finished';
      v_state := v_state || jsonb_build_object(
        'pattern', v_word,
        'result', jsonb_build_object('guessed', v_guessed, 'word', v_word)
      );
    end if;
  end if;

  update public.game_sessions gs
  set state = v_state,
      status = v_status,
      current_turn_user_id = case when v_status = 'finished' then null else gs.current_turn_user_id end,
      winner_user_id = case
        when v_status <> 'finished' then null
        when v_guessed then v_user_id
        else gs.created_by
      end,
      move_count = gs.move_count + 1,
      last_move_at = now(),
      finished_at = case when v_status = 'finished' then now() else null end
  where gs.id = v_session.id
  returning * into v_session;

  if v_status = 'finished' then
    perform private.add_game_timeline_item(v_session.id);

    v_sender_name := private.notification_display_name(v_user_id);
    if v_session.game_type = 'two_truths' then
      v_title := case
        when v_guessed then format('🤥 %s spotted your lie', v_sender_name)
        else format('🤥 Your lie fooled %s', v_sender_name)
      end;
      v_body := 'Your turn to be guessed? Tell them three more.';
    else
      v_title := case
        when v_guessed then format('🌸 %s guessed your word', v_sender_name)
        else format('🌸 %s ran out of petals', v_sender_name)
      end;
      v_body := 'Plant another word whenever you like.';
    end if;

    perform private.enqueue_game_notification(v_session, v_session.created_by, 'game_result', v_title, v_body);
  end if;

  return query select v_session.id, v_status, v_is_correct;
end;
$$;

revoke all on function private.clean_prompt_questions(jsonb) from public;
revoke all on function private.clean_text_answers(jsonb, integer, integer) from public;
revoke all on function private.petals_pattern(text, jsonb) from public;
revoke all on function private.new_memory_layout() from public;

revoke all on function public.start_game_session(text, jsonb) from public, anon;
revoke all on function public.submit_game_answer(uuid, jsonb) from public, anon;
revoke all on function public.play_game_move(uuid, jsonb) from public, anon;
revoke all on function public.rate_finish_sentence(uuid, jsonb) from public, anon;
revoke all on function public.start_secret_round(text, jsonb) from public, anon;
revoke all on function public.submit_secret_guess(uuid, jsonb) from public, anon;

grant execute on function public.start_game_session(text, jsonb) to authenticated;
grant execute on function public.submit_game_answer(uuid, jsonb) to authenticated;
grant execute on function public.play_game_move(uuid, jsonb) to authenticated;
grant execute on function public.rate_finish_sentence(uuid, jsonb) to authenticated;
grant execute on function public.start_secret_round(text, jsonb) to authenticated;
grant execute on function public.submit_secret_guess(uuid, jsonb) to authenticated;
