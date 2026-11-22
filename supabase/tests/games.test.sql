begin;

create extension if not exists pgtap with schema extensions;

select plan(50);

-- 1101 and 1102 are a couple; 1103 and 1104 are another couple.
insert into auth.users (id)
values
  ('00000000-0000-4000-8000-000000001101'),
  ('00000000-0000-4000-8000-000000001102'),
  ('00000000-0000-4000-8000-000000001103'),
  ('00000000-0000-4000-8000-000000001104');

insert into public.couples (id, created_by, status)
values
  ('10000000-0000-4000-8000-000000001101', '00000000-0000-4000-8000-000000001101', 'active'),
  ('10000000-0000-4000-8000-000000001102', '00000000-0000-4000-8000-000000001103', 'active');

insert into public.couple_members (id, couple_id, user_id, role, status)
values
  ('20000000-0000-4000-8000-000000001101', '10000000-0000-4000-8000-000000001101', '00000000-0000-4000-8000-000000001101', 'partner', 'active'),
  ('20000000-0000-4000-8000-000000001102', '10000000-0000-4000-8000-000000001101', '00000000-0000-4000-8000-000000001102', 'partner', 'active'),
  ('20000000-0000-4000-8000-000000001103', '10000000-0000-4000-8000-000000001102', '00000000-0000-4000-8000-000000001103', 'partner', 'active'),
  ('20000000-0000-4000-8000-000000001104', '10000000-0000-4000-8000-000000001102', '00000000-0000-4000-8000-000000001104', 'partner', 'active');

insert into public.notification_preferences (user_id)
values
  ('00000000-0000-4000-8000-000000001101'),
  ('00000000-0000-4000-8000-000000001102')
on conflict (user_id) do nothing;

create or replace function pg_temp.session_id(p_game_type text, p_status text default 'active')
returns uuid
language sql
as $$
  select gs.id
  from public.game_sessions gs
  where gs.couple_id = '10000000-0000-4000-8000-000000001101'
    and gs.game_type = p_game_type
    and gs.status = p_status
  limit 1;
$$;

create or replace function pg_temp.act_as(p_user_suffix text)
returns void
language sql
as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000' || p_user_suffix, true),
         set_config('request.jwt.claim.role', 'authenticated', true);
$$;

set local role authenticated;

-- This or That -----------------------------------------------------------------------------------

select pg_temp.act_as('1101');

select is(
  (
    select created
    from public.start_game_session(
      'this_or_that',
      '{"questions": [{"id": "q1", "a": "Sunrise", "b": "Sunset"}, {"id": "q2", "a": "Tea", "b": "Coffee", "secret": "x"}, {"id": "q3", "a": "Beach", "b": "Mountains"}]}'
    )
  ),
  true,
  'this or that: a partner can start a round'
);

select is(
  (select created from public.start_game_session('this_or_that', '{}')),
  false,
  'this or that: starting again returns the round already going'
);

select is(
  (select gs.state -> 'questions' -> 1 from public.game_sessions gs where gs.id = pg_temp.session_id('this_or_that')),
  '{"id": "q2", "a": "Tea", "b": "Coffee"}'::jsonb,
  'this or that: only known question fields are kept'
);

select throws_ok(
  $$ select * from public.start_game_session('guess_my_answer', '{"questions": [{"id": "q1", "prompt": "Pick", "options": ["A", "B"]}]}') $$,
  '22023',
  'Each round needs between 3 and 10 questions',
  'games: a round needs at least three questions'
);

select pg_temp.act_as('1103');

select is(
  (select count(*) from public.game_sessions where couple_id = '10000000-0000-4000-8000-000000001101'),
  0::bigint,
  'games: another couple cannot see the round'
);

reset role;
select set_config('test.this_or_that_id', pg_temp.session_id('this_or_that')::text, true);
set local role authenticated;

select throws_ok(
  format($$ select * from public.submit_game_answer(%L, '{"picks": ["a", "a", "a"]}') $$, current_setting('test.this_or_that_id')),
  'P0002',
  'Game not found',
  'games: another couple cannot play the round'
);

select pg_temp.act_as('1101');

select throws_ok(
  format($$ select * from public.submit_game_answer(%L, '{"picks": ["a", "c"]}') $$, current_setting('test.this_or_that_id')),
  '22023',
  'Answer every question before sending',
  'this or that: every question needs a pick'
);

select is(
  (select status from public.submit_game_answer(current_setting('test.this_or_that_id')::uuid, '{"picks": ["a", "b", "a"]}')),
  'active',
  'this or that: the round stays open after one partner plays'
);

select throws_ok(
  format($$ select * from public.submit_game_answer(%L, '{"picks": ["b", "b", "b"]}') $$, current_setting('test.this_or_that_id')),
  '23514',
  'You already played this round',
  'this or that: a partner plays a round once'
);

select pg_temp.act_as('1102');

select is(
  (select count(*) from public.game_answers where game_session_id = current_setting('test.this_or_that_id')::uuid),
  0::bigint,
  'this or that: picks stay hidden from the partner until they play'
);

select is(
  (select status from public.submit_game_answer(current_setting('test.this_or_that_id')::uuid, '{"picks": ["a", "a", "a"]}')),
  'finished',
  'this or that: the round finishes when both have played'
);

select is(
  (select count(*) from public.game_answers where game_session_id = current_setting('test.this_or_that_id')::uuid),
  2::bigint,
  'this or that: both picks are revealed once it finishes'
);

select is(
  (select gs.state -> 'result' from public.game_sessions gs where gs.id = current_setting('test.this_or_that_id')::uuid),
  '{"matches": 2, "total": 3}'::jsonb,
  'this or that: matches are counted'
);

select is(
  (select payload ->> 'matches' from public.timeline_items where type = 'game_finished' and payload ->> 'game_session_id' = current_setting('test.this_or_that_id')),
  '2',
  'this or that: the finished round is saved to the timeline'
);

reset role;

select is(
  (
    select string_agg(nq.type || '>' || right(nq.recipient_user_id::text, 4), ',' order by nq.type)
    from public.notification_queue nq
    where nq.source_id = current_setting('test.this_or_that_id')::uuid
  ),
  'game_result>1101,game_turn>1102',
  'this or that: the partner is invited to play, then the first player hears the result'
);

select is(
  (
    select count(*)
    from public.notification_queue nq
    where nq.source_id = current_setting('test.this_or_that_id')::uuid
      and (nq.title || nq.body) ~* 'sunrise|sunset|tea|coffee|beach|mountain'
  ),
  0::bigint,
  'this or that: notifications never include questions or picks'
);

set local role authenticated;

-- Guess my answer --------------------------------------------------------------------------------

select pg_temp.act_as('1101');

select is(
  (
    select created
    from public.start_game_session(
      'guess_my_answer',
      '{"questions": [{"id": "g1", "prompt": "Perfect Sunday", "options": ["Sleep in", "Hike", "Brunch"]}, {"id": "g2", "prompt": "Comfort food", "options": ["Soup", "Pizza"]}, {"id": "g3", "prompt": "Dream trip", "options": ["Japan", "Peru", "Iceland", "Kenya"]}]}'
    )
  ),
  true,
  'guess my answer: a partner can start a round'
);

reset role;
select set_config('test.guess_id', pg_temp.session_id('guess_my_answer')::text, true);
set local role authenticated;

select throws_ok(
  format($$ select * from public.submit_game_answer(%L, '{"mine": [0, 2, 0], "guesses": [0, 0, 0]}') $$, current_setting('test.guess_id')),
  '22023',
  'Answer every question before sending',
  'guess my answer: answers must be one of the options'
);

select is(
  (select status from public.submit_game_answer(current_setting('test.guess_id')::uuid, '{"mine": [0, 1, 2], "guesses": [1, 1, 3]}')),
  'active',
  'guess my answer: the first partner plays'
);

select pg_temp.act_as('1102');

select is(
  (select status from public.submit_game_answer(current_setting('test.guess_id')::uuid, '{"mine": [1, 0, 3], "guesses": [0, 1, 0]}')),
  'finished',
  'guess my answer: the second partner finishes the round'
);

select is(
  (select gs.state -> 'result' from public.game_sessions gs where gs.id = current_setting('test.guess_id')::uuid),
  '{"total": 3, "correct": {"00000000-0000-4000-8000-000000001101": 2, "00000000-0000-4000-8000-000000001102": 2}}'::jsonb,
  'guess my answer: each partner''s correct guesses are counted'
);

-- Tic-tac-toe ------------------------------------------------------------------------------------

select pg_temp.act_as('1101');

select is(
  (select created from public.start_game_session('tic_tac_toe')),
  true,
  'tic-tac-toe: a partner can start a game'
);

reset role;
select set_config('test.ttt_id', pg_temp.session_id('tic_tac_toe')::text, true);
set local role authenticated;

select pg_temp.act_as('1102');

select throws_ok(
  format($$ select * from public.play_game_move(%L, '{"cell": 4}') $$, current_setting('test.ttt_id')),
  '23514',
  'It''s not your turn yet',
  'tic-tac-toe: the partner who started moves first'
);

select pg_temp.act_as('1101');

select is(
  (select current_turn_user_id from public.play_game_move(current_setting('test.ttt_id')::uuid, '{"cell": 0}')),
  '00000000-0000-4000-8000-000000001102'::uuid,
  'tic-tac-toe: the turn passes after a move'
);

select pg_temp.act_as('1102');

select throws_ok(
  format($$ select * from public.play_game_move(%L, '{"cell": 0}') $$, current_setting('test.ttt_id')),
  '23514',
  'That spot is already taken',
  'tic-tac-toe: a taken spot cannot be played'
);

select throws_ok(
  format($$ select * from public.play_game_move(%L, '{"cell": 9}') $$, current_setting('test.ttt_id')),
  '22023',
  'That move isn''t on the board',
  'tic-tac-toe: moves must be on the board'
);

select lives_ok(
  format($$ select * from public.play_game_move(%L, '{"cell": 3}') $$, current_setting('test.ttt_id')),
  'tic-tac-toe: the partner plays their move'
);

select pg_temp.act_as('1101');
select * from public.play_game_move(current_setting('test.ttt_id')::uuid, '{"cell": 1}');
select pg_temp.act_as('1102');
select * from public.play_game_move(current_setting('test.ttt_id')::uuid, '{"cell": 4}');
select pg_temp.act_as('1101');

select is(
  (select winner_user_id from public.play_game_move(current_setting('test.ttt_id')::uuid, '{"cell": 2}')),
  '00000000-0000-4000-8000-000000001101'::uuid,
  'tic-tac-toe: three in a row wins'
);

select is(
  (select gs.state -> 'winning_line' from public.game_sessions gs where gs.id = current_setting('test.ttt_id')::uuid),
  '[0, 1, 2]'::jsonb,
  'tic-tac-toe: the winning line is saved for the board to highlight'
);

select pg_temp.act_as('1102');

select throws_ok(
  format($$ select * from public.play_game_move(%L, '{"cell": 8}') $$, current_setting('test.ttt_id')),
  '23514',
  'This game has already finished',
  'tic-tac-toe: a finished game takes no more moves'
);

reset role;

select is(
  (select count(*) from public.notification_queue where source_id = current_setting('test.ttt_id')::uuid),
  1::bigint,
  'tic-tac-toe: only the first move of a live game sends a notification'
);

set local role authenticated;

-- Dots and boxes ---------------------------------------------------------------------------------

select pg_temp.act_as('1101');
select * from public.start_game_session('dots_and_boxes');

reset role;
select set_config('test.dots_id', pg_temp.session_id('dots_and_boxes')::text, true);
set local role authenticated;

-- The top-left box is h0 (top), h4 (bottom), v0 (left), and v1 (right) on a 4 x 4 board.
select * from public.play_game_move(current_setting('test.dots_id')::uuid, '{"edge": "h", "index": 0}');
select pg_temp.act_as('1102');
select * from public.play_game_move(current_setting('test.dots_id')::uuid, '{"edge": "h", "index": 4}');
select pg_temp.act_as('1101');
select * from public.play_game_move(current_setting('test.dots_id')::uuid, '{"edge": "v", "index": 0}');
select pg_temp.act_as('1102');

select is(
  (select current_turn_user_id from public.play_game_move(current_setting('test.dots_id')::uuid, '{"edge": "v", "index": 1}')),
  '00000000-0000-4000-8000-000000001102'::uuid,
  'dots and boxes: closing a box earns another line'
);

select is(
  (select jsonb_build_array(gs.state -> 'scores', gs.state -> 'boxes' -> 0) from public.game_sessions gs where gs.id = current_setting('test.dots_id')::uuid),
  '[[0, 1], 1]'::jsonb,
  'dots and boxes: the closed box and its point go to whoever closed it'
);

select throws_ok(
  format($$ select * from public.play_game_move(%L, '{"edge": "v", "index": 1}') $$, current_setting('test.dots_id')),
  '23514',
  'That line is already drawn',
  'dots and boxes: a drawn line cannot be drawn again'
);

-- Doodle and guess -------------------------------------------------------------------------------

select pg_temp.act_as('1101');

select throws_ok(
  $$ select * from public.start_doodle_round('cat', '[{"c": "#B8524A", "w": 6, "p": [10, 10, 2000, 20]}]') $$,
  '22023',
  'This drawing can''t be sent',
  'doodle: strokes must stay on the canvas'
);

select lives_ok(
  $$ select * from public.start_doodle_round('Cat', '[{"c": "#B8524A", "w": 6, "p": [10, 10, 500.4, 20, 900, 900]}]') $$,
  'doodle: a partner can send a drawing'
);

reset role;
select set_config('test.doodle_id', pg_temp.session_id('doodle_guess')::text, true);
set local role authenticated;

select throws_ok(
  $$ select * from public.start_doodle_round('dog', '[{"c": "#B8524A", "w": 6, "p": [10, 10, 20, 20]}]') $$,
  '23514',
  'A doodle is already waiting to be guessed',
  'doodle: one doodle waits to be guessed at a time'
);

select throws_ok(
  format($$ select * from public.submit_doodle_guess(%L, 'cat') $$, current_setting('test.doodle_id')),
  '42501',
  'Only your partner can guess this doodle',
  'doodle: the drawer cannot guess their own doodle'
);

select pg_temp.act_as('1102');

select is(
  (
    select jsonb_build_array(
      (select count(*) from public.game_answers where game_session_id = gs.id),
      gs.state ->> 'word_pattern',
      gs.state -> 'strokes' -> 0 -> 'p' -> 2,
      gs.state::text ~* 'cat'
    )
    from public.game_sessions gs
    where gs.id = current_setting('test.doodle_id')::uuid
  ),
  '[0, "___", 500, false]'::jsonb,
  'doodle: the guesser sees the drawing and the blanks, never the word'
);

select is(
  (select guesses_left from public.submit_doodle_guess(current_setting('test.doodle_id')::uuid, 'dog')),
  2,
  'doodle: a wrong guess uses one of three tries'
);

select is(
  (select is_correct from public.submit_doodle_guess(current_setting('test.doodle_id')::uuid, ' Cats ')),
  true,
  'doodle: a close plural still counts'
);

select is(
  (select answer ->> 'word' from public.game_answers where game_session_id = current_setting('test.doodle_id')::uuid),
  'cat',
  'doodle: the word is revealed once the round is over'
);

reset role;

select is(
  jsonb_build_array(
    private.doodle_guess_matches('Apples', 'apple'),
    private.doodle_guess_matches('headphone', 'headphones'),
    private.doodle_guess_matches('ice-cream', 'ice cream'),
    private.doodle_guess_matches('dog', 'cat')
  ),
  '[true, true, true, false]'::jsonb,
  'doodle: guesses forgive plurals, case, and spacing, but not a different word'
);

set local role authenticated;

-- Ending a round early ---------------------------------------------------------------------------

select pg_temp.act_as('1101');
select * from public.start_game_session(
  'this_or_that',
  '{"questions": [{"id": "q1", "a": "Rain", "b": "Snow"}, {"id": "q2", "a": "Cats", "b": "Dogs"}, {"id": "q3", "a": "Books", "b": "Films"}]}'
);

reset role;
select set_config('test.cancelled_id', pg_temp.session_id('this_or_that')::text, true);
set local role authenticated;

select * from public.submit_game_answer(current_setting('test.cancelled_id')::uuid, '{"picks": ["a", "a", "b"]}');
select pg_temp.act_as('1102');
select public.cancel_game_session(current_setting('test.cancelled_id')::uuid);

select is(
  (select count(*) from public.game_answers where game_session_id = current_setting('test.cancelled_id')::uuid),
  0::bigint,
  'games: ending a round early keeps the other partner''s picks hidden'
);

-- Tap together -----------------------------------------------------------------------------------

select pg_temp.act_as('1101');

select is(
  public.invite_partner_to_tap_together(),
  'sent',
  'tap together: a partner can invite the other'
);

select is(
  public.invite_partner_to_tap_together(),
  'already_invited',
  'tap together: invitations are limited to one every ten minutes'
);

select is(
  public.record_tap_together(12),
  true,
  'tap together: holding on together is saved to the timeline'
);

select pg_temp.act_as('1102');

select is(
  public.record_tap_together(20),
  false,
  'tap together: the second phone''s report doesn''t add another moment'
);

select is(
  (select payload ->> 'held_seconds' from public.timeline_items where type = 'tap_together'),
  '20',
  'tap together: the moment keeps the longest hold'
);

reset role;

select is(
  jsonb_build_array(
    private.can_use_couple_channel('tap-together:10000000-0000-4000-8000-000000001101', '00000000-0000-4000-8000-000000001102'),
    private.can_use_couple_channel('tap-together:10000000-0000-4000-8000-000000001101', '00000000-0000-4000-8000-000000001103'),
    private.can_use_couple_channel('tap-together:not-a-couple', '00000000-0000-4000-8000-000000001101'),
    private.can_use_couple_channel('presence:10000000-0000-4000-8000-000000001101', '00000000-0000-4000-8000-000000001101')
  ),
  '[true, false, false, false]'::jsonb,
  'tap together: only the couple can use their live channel'
);

select * from finish();
rollback;
