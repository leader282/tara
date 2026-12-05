begin;

create extension if not exists pgtap with schema extensions;

select plan(35);

-- 1201 and 1202 are a couple; 1203 and 1204 are another couple.
insert into auth.users (id)
values
  ('00000000-0000-4000-8000-000000001201'),
  ('00000000-0000-4000-8000-000000001202'),
  ('00000000-0000-4000-8000-000000001203'),
  ('00000000-0000-4000-8000-000000001204');

insert into public.couples (id, created_by, status)
values
  ('10000000-0000-4000-8000-000000001201', '00000000-0000-4000-8000-000000001201', 'active'),
  ('10000000-0000-4000-8000-000000001202', '00000000-0000-4000-8000-000000001203', 'active');

insert into public.couple_members (id, couple_id, user_id, role, status)
values
  ('20000000-0000-4000-8000-000000001201', '10000000-0000-4000-8000-000000001201', '00000000-0000-4000-8000-000000001201', 'partner', 'active'),
  ('20000000-0000-4000-8000-000000001202', '10000000-0000-4000-8000-000000001201', '00000000-0000-4000-8000-000000001202', 'partner', 'active'),
  ('20000000-0000-4000-8000-000000001203', '10000000-0000-4000-8000-000000001202', '00000000-0000-4000-8000-000000001203', 'partner', 'active'),
  ('20000000-0000-4000-8000-000000001204', '10000000-0000-4000-8000-000000001202', '00000000-0000-4000-8000-000000001204', 'partner', 'active');

insert into public.notification_preferences (user_id)
values
  ('00000000-0000-4000-8000-000000001201'),
  ('00000000-0000-4000-8000-000000001202')
on conflict (user_id) do nothing;

create or replace function pg_temp.session_id(p_game_type text)
returns uuid
language sql
security definer
as $$
  select gs.id
  from public.game_sessions gs
  where gs.couple_id = '10000000-0000-4000-8000-000000001201'
    and gs.game_type = p_game_type
  order by gs.created_at desc
  limit 1;
$$;

create or replace function pg_temp.session_state(p_game_type text)
returns jsonb
language sql
security definer
as $$
  select gs.state from public.game_sessions gs where gs.id = pg_temp.session_id(p_game_type);
$$;

create or replace function pg_temp.session_status(p_game_type text)
returns text
language sql
security definer
as $$
  select gs.status from public.game_sessions gs where gs.id = pg_temp.session_id(p_game_type);
$$;

create or replace function pg_temp.act_as(p_user_suffix text)
returns void
language sql
as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000' || p_user_suffix, true),
         set_config('request.jwt.claim.role', 'authenticated', true);
$$;

create or replace function pg_temp.move(p_game_type text, p_move jsonb)
returns text
language sql
as $$
  select status from public.play_game_move(pg_temp.session_id(p_game_type), p_move);
$$;

set local role authenticated;

-- Connect Four ----------------------------------------------------------------------------------

select pg_temp.act_as('1201');
select * from public.start_game_session('connect_four');

select is(
  jsonb_array_length(pg_temp.session_state('connect_four') -> 'board'),
  42,
  'connect four: a fresh board has six rows of seven'
);

select is(pg_temp.move('connect_four', '{"col": 3}'), 'active', 'connect four: the first player drops a piece');

select is(
  (pg_temp.session_state('connect_four') -> 'board' ->> 38)::integer,
  0,
  'connect four: the piece falls to the bottom row'
);

select throws_ok(
  $$ select pg_temp.move('connect_four', '{"col": 3}') $$,
  '23514',
  'It''s not your turn yet',
  'connect four: you wait for your partner'
);

-- 1201 stacks column 0; 1202 stacks column 1. 1201 completes four in column 0.
select pg_temp.act_as('1202');
select pg_temp.move('connect_four', '{"col": 1}');
select pg_temp.act_as('1201');
select pg_temp.move('connect_four', '{"col": 0}');
select pg_temp.act_as('1202');
select pg_temp.move('connect_four', '{"col": 1}');
select pg_temp.act_as('1201');
select pg_temp.move('connect_four', '{"col": 0}');
select pg_temp.act_as('1202');
select pg_temp.move('connect_four', '{"col": 1}');
select pg_temp.act_as('1201');
select pg_temp.move('connect_four', '{"col": 0}');
select pg_temp.act_as('1202');
select pg_temp.move('connect_four', '{"col": 6}');
select pg_temp.act_as('1201');

select is(pg_temp.move('connect_four', '{"col": 0}'), 'finished', 'connect four: four in a column wins');

select is(
  pg_temp.session_state('connect_four') -> 'winning_line',
  '[14, 21, 28, 35]'::jsonb,
  'connect four: the winning cells are highlighted'
);

select is(
  (select winner_user_id from public.game_sessions where id = pg_temp.session_id('connect_four')),
  '00000000-0000-4000-8000-000000001201'::uuid,
  'connect four: the winner is recorded'
);

-- Memory match ----------------------------------------------------------------------------------

select * from public.start_game_session('memory_match');

select is(
  (
    select count(*)
    from jsonb_array_elements(pg_temp.session_state('memory_match') -> 'cards') as card
    where card.value <> 'null'::jsonb
  ),
  0::bigint,
  'memory match: every card starts face down in the shared state'
);

select throws_ok(
  $$ select * from private.game_secrets $$,
  '42501',
  null,
  'memory match: partners cannot read the hidden layout'
);

reset role;
create temporary table memory_pairs on commit drop as
select
  (array_agg(card.ordinality - 1 order by card.ordinality))[1]::integer as first_card,
  (array_agg(card.ordinality - 1 order by card.ordinality))[2]::integer as second_card,
  min(card.ordinality) as sort_key
from private.game_secrets gsec
cross join lateral jsonb_array_elements_text(gsec.secret -> 'cards') with ordinality as card(symbol, ordinality)
where gsec.game_session_id = pg_temp.session_id('memory_match')
group by card.symbol;
grant select on memory_pairs to authenticated;
set local role authenticated;
select pg_temp.act_as('1201');

select is(
  pg_temp.move('memory_match', jsonb_build_object('card', (select first_card from memory_pairs order by sort_key limit 1))),
  'active',
  'memory match: the first card of a turn flips'
);

select is(
  pg_temp.session_state('memory_match') -> 'face_up' ? 'symbol',
  true,
  'memory match: the flipped card shows to both partners'
);

select pg_temp.move('memory_match', jsonb_build_object('card', (select second_card from memory_pairs order by sort_key limit 1)));

select is(
  (pg_temp.session_state('memory_match') -> 'scores' ->> 0)::integer,
  1,
  'memory match: a pair scores'
);

select is(
  (select current_turn_user_id from public.game_sessions where id = pg_temp.session_id('memory_match')),
  '00000000-0000-4000-8000-000000001201'::uuid,
  'memory match: a pair earns another turn'
);

-- A miss passes the turn: one card from the second pair, one from the third.
select pg_temp.move('memory_match', jsonb_build_object('card', (select first_card from memory_pairs order by sort_key offset 1 limit 1)));
select pg_temp.move('memory_match', jsonb_build_object('card', (select first_card from memory_pairs order by sort_key offset 2 limit 1)));

select is(
  (select current_turn_user_id from public.game_sessions where id = pg_temp.session_id('memory_match')),
  '00000000-0000-4000-8000-000000001202'::uuid,
  'memory match: a miss passes the turn'
);

select is(
  pg_temp.session_state('memory_match') -> 'last_turn' -> 'matched',
  'false'::jsonb,
  'memory match: the missed pair stays visible for the partner'
);

-- Two truths and a lie --------------------------------------------------------------------------

select throws_ok(
  $$ select * from public.start_secret_round('two_truths', '{"statements": ["One", "Two"], "lie": 0}') $$,
  '22023',
  'Write three statements first',
  'two truths: it takes three statements'
);

select * from public.start_secret_round(
  'two_truths',
  '{"statements": ["I have been to Japan", "I can juggle", "I hate chocolate"], "lie": 2}'
);

select is(
  pg_temp.session_state('two_truths') ? 'lie',
  false,
  'two truths: which one is the lie stays hidden'
);

select throws_ok(
  format($$ select * from public.submit_secret_guess(%L, '{"index": 1}') $$, pg_temp.session_id('two_truths')),
  '42501',
  'Only your partner can guess this one',
  'two truths: the teller cannot guess'
);

select pg_temp.act_as('1202');

select is(
  (select count(*) from public.game_answers where game_session_id = pg_temp.session_id('two_truths')),
  0::bigint,
  'two truths: the guesser cannot read the answer early'
);

select is(
  (select is_correct from public.submit_secret_guess(pg_temp.session_id('two_truths'), '{"index": 2}')),
  true,
  'two truths: spotting the lie is correct'
);

select is(
  pg_temp.session_state('two_truths') -> 'result',
  '{"guessed": true, "lie": 2}'::jsonb,
  'two truths: the result reveals the lie'
);

-- Petals ----------------------------------------------------------------------------------------

select pg_temp.act_as('1201');

select throws_ok(
  $$ select * from public.start_secret_round('petals', '{"word": "r2d2"}') $$,
  '22023',
  'Pick a word with letters only',
  'petals: words are letters only'
);

select * from public.start_secret_round('petals', '{"word": "Ice Cream", "hint": "Food"}');

select is(
  pg_temp.session_state('petals') ->> 'pattern',
  '___ _____',
  'petals: the guesser sees blanks and spaces'
);

select pg_temp.act_as('1202');

select is(
  (select is_correct from public.submit_secret_guess(pg_temp.session_id('petals'), '{"letter": "e"}')),
  true,
  'petals: a letter in the word is a hit'
);

select is(
  pg_temp.session_state('petals') ->> 'pattern',
  '__e __e__',
  'petals: hits fill in every place the letter appears'
);

select throws_ok(
  format($$ select * from public.submit_secret_guess(%L, '{"letter": "e"}') $$, pg_temp.session_id('petals')),
  '23514',
  'That letter is already taken',
  'petals: a letter can only be tried once'
);

select is(
  (select is_correct from public.submit_secret_guess(pg_temp.session_id('petals'), '{"letter": "z"}')),
  false,
  'petals: a miss is not a hit'
);

select is(
  (pg_temp.session_state('petals') ->> 'misses')::integer,
  1,
  'petals: a miss costs a petal'
);

select is(
  (select status from public.submit_secret_guess(pg_temp.session_id('petals'), '{"word": "ice-cream"}')),
  'finished',
  'petals: solving the word ends the round'
);

select is(
  (select winner_user_id from public.game_sessions where id = pg_temp.session_id('petals')),
  '00000000-0000-4000-8000-000000001202'::uuid,
  'petals: the guesser wins by solving it'
);

-- Heart to heart --------------------------------------------------------------------------------

select throws_ok(
  $$ select * from public.start_game_session('heart_to_heart', '{"level": "wild", "questions": [{"id": "a", "prompt": "A"}, {"id": "b", "prompt": "B"}, {"id": "c", "prompt": "C"}]}') $$,
  '22023',
  'Game questions are not valid',
  'heart to heart: only known levels'
);

select * from public.start_game_session(
  'heart_to_heart',
  '{"level": "deep", "questions": [{"id": "h1", "prompt": "What scares you?"}, {"id": "h2", "prompt": "What calms you?"}, {"id": "h3", "prompt": "What do you hope for?"}]}'
);

select is(
  (select status from public.submit_game_answer(pg_temp.session_id('heart_to_heart'), '{"answers": ["Spiders", "Rain", "Us"]}')),
  'active',
  'heart to heart: the first answers wait for the partner'
);

select pg_temp.act_as('1201');

select is(
  (select status from public.submit_game_answer(pg_temp.session_id('heart_to_heart'), '{"answers": ["Heights", "Tea", "A garden"]}')),
  'finished',
  'heart to heart: both answers reveal the round'
);

-- Finish my sentence ----------------------------------------------------------------------------

select * from public.start_game_session(
  'finish_sentence',
  '{"questions": [{"id": "f1", "prompt": "My comfort movie is"}, {"id": "f2", "prompt": "I always order"}, {"id": "f3", "prompt": "My dream job is"}]}'
);

select submit_game_answer from public.submit_game_answer(
  pg_temp.session_id('finish_sentence'),
  '{"mine": ["Up", "Noodles", "Chef"], "guesses": ["Titanic", "Pizza", "Pilot"]}'
);

select throws_ok(
  format($$ select public.rate_finish_sentence(%L, '[2, 1, 0]') $$, pg_temp.session_id('finish_sentence')),
  '23514',
  'Answer every question before sending',
  'finish my sentence: guesses are rated after both play'
);

select pg_temp.act_as('1202');
select submit_game_answer from public.submit_game_answer(
  pg_temp.session_id('finish_sentence'),
  '{"mine": ["Titanic", "Pizza", "Pilot"], "guesses": ["Up", "Noodles", "Teacher"]}'
);

select is(
  public.rate_finish_sentence(pg_temp.session_id('finish_sentence'), '[2, 2, 0]') -> '00000000-0000-4000-8000-000000001202',
  '[2, 2, 0]'::jsonb,
  'finish my sentence: a partner rates the guesses about them'
);

reset role;

select * from finish();
rollback;
