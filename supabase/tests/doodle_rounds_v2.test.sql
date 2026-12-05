begin;

create extension if not exists pgtap with schema extensions;

select plan(14);

-- 1301 and 1302 are a couple; 1303 is in another couple.
insert into auth.users (id)
values
  ('00000000-0000-4000-8000-000000001301'),
  ('00000000-0000-4000-8000-000000001302'),
  ('00000000-0000-4000-8000-000000001303'),
  ('00000000-0000-4000-8000-000000001304');

insert into public.couples (id, created_by, status)
values
  ('10000000-0000-4000-8000-000000001301', '00000000-0000-4000-8000-000000001301', 'active'),
  ('10000000-0000-4000-8000-000000001302', '00000000-0000-4000-8000-000000001303', 'active');

insert into public.couple_members (id, couple_id, user_id, role, status)
values
  ('20000000-0000-4000-8000-000000001301', '10000000-0000-4000-8000-000000001301', '00000000-0000-4000-8000-000000001301', 'partner', 'active'),
  ('20000000-0000-4000-8000-000000001302', '10000000-0000-4000-8000-000000001301', '00000000-0000-4000-8000-000000001302', 'partner', 'active'),
  ('20000000-0000-4000-8000-000000001303', '10000000-0000-4000-8000-000000001302', '00000000-0000-4000-8000-000000001303', 'partner', 'active'),
  ('20000000-0000-4000-8000-000000001304', '10000000-0000-4000-8000-000000001302', '00000000-0000-4000-8000-000000001304', 'partner', 'active');

insert into public.notification_preferences (user_id)
values
  ('00000000-0000-4000-8000-000000001301'),
  ('00000000-0000-4000-8000-000000001302')
on conflict (user_id) do nothing;

create or replace function pg_temp.doodle_id()
returns uuid
language sql
security definer
as $$
  select current_setting('test.doodle_id')::uuid;
$$;

create or replace function pg_temp.doodle_state()
returns jsonb
language sql
security definer
as $$
  select gs.state from public.game_sessions gs where gs.id = pg_temp.doodle_id();
$$;

create or replace function pg_temp.doodle_status()
returns text
language sql
security definer
as $$
  select gs.status from public.game_sessions gs where gs.id = pg_temp.doodle_id();
$$;

-- Moves the guess deadline into the past, as if the timer ran out.
create or replace function pg_temp.run_out_the_clock()
returns void
language sql
security definer
as $$
  update public.game_sessions gs
  set state = gs.state || jsonb_build_object('guess_deadline', now() - interval '1 minute')
  where gs.id = pg_temp.doodle_id();
$$;

create or replace function pg_temp.act_as(p_user_suffix text)
returns void
language sql
as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000' || p_user_suffix, true),
         set_config('request.jwt.claim.role', 'authenticated', true);
$$;

set local role authenticated;

-- Pick from four --------------------------------------------------------------------------------

select pg_temp.act_as('1301');

select throws_ok(
  $$ select * from public.start_doodle_round('cat', '[{"c":"#231a16","w":8,"p":[1,1,9,9]}]', '{"choices": ["dog", "fish", "bird", "frog"]}') $$,
  '22023',
  'Pick-from-four needs four words',
  'doodle: the four choices must include the word'
);

select throws_ok(
  $$ select * from public.start_doodle_round('cat', '[{"c":"#231a16","w":8,"p":[1,1,9,9]}]', '{"guess_seconds": 45}') $$,
  '22023',
  'Those round settings aren''t available',
  'doodle: only the offered timers are accepted'
);

select set_config('test.doodle_id', game_session_id::text, true) from public.start_doodle_round(
  'cat',
  '[{"c":"#231a16","w":8,"p":[1,1,9,9]}]',
  '{"choices": ["dog", "Cat", "fish", "bird"], "draw_seconds": 60}'
);

select is((pg_temp.doodle_state() ->> 'max_guesses')::integer, 1, 'doodle: pick-from-four gives one try');
select is(jsonb_array_length(pg_temp.doodle_state() -> 'choices'), 4, 'doodle: the four choices are shared');
select ok((pg_temp.doodle_state() -> 'choices') ? 'cat', 'doodle: choices are lowercased and include the word');
select is((pg_temp.doodle_state() ->> 'draw_seconds')::integer, 60, 'doodle: the drawing time is kept for the record');

select pg_temp.act_as('1302');

select throws_ok(
  format($$ select * from public.submit_doodle_guess(%L, 'kitten') $$, pg_temp.doodle_id()),
  '22023',
  'Pick one of the four words',
  'doodle: a pick-from-four guess must be one of the choices'
);

select is(
  (select is_correct from public.submit_doodle_guess(pg_temp.doodle_id(), 'Cat')),
  true,
  'doodle: picking the right word wins'
);

-- Guess timer -----------------------------------------------------------------------------------

select pg_temp.act_as('1302');
select set_config('test.doodle_id', game_session_id::text, true) from public.start_doodle_round('moon', '[{"c":"#231a16","w":8,"p":[1,1,9,9]}]', '{"guess_seconds": 30}');

select is(public.open_doodle_round(pg_temp.doodle_id()), null, 'doodle: the drawer opening it does not start the timer');

select pg_temp.act_as('1301');
select ok(public.open_doodle_round(pg_temp.doodle_id()) > now(), 'doodle: the guesser opening it starts the timer');

select is(public.expire_doodle_round(pg_temp.doodle_id()), 'active', 'doodle: a running timer cannot be expired early');

select pg_temp.run_out_the_clock();

select is(
  (select status from public.submit_doodle_guess(pg_temp.doodle_id(), 'moon')),
  'finished',
  'doodle: a guess after time is up finishes the round'
);

select is(
  pg_temp.doodle_state() -> 'result',
  '{"guessed": false, "word": "moon", "timed_out": true}'::jsonb,
  'doodle: a timed-out round reveals the word and is not guessed'
);

-- Live channel ----------------------------------------------------------------------------------

select is(
  array[
    private.can_use_couple_channel('doodle-live:10000000-0000-4000-8000-000000001301', '00000000-0000-4000-8000-000000001301'),
    private.can_use_couple_channel('doodle-live:10000000-0000-4000-8000-000000001301', '00000000-0000-4000-8000-000000001303'),
    private.can_use_couple_channel('tap-together:10000000-0000-4000-8000-000000001301', '00000000-0000-4000-8000-000000001302'),
    private.can_use_couple_channel('somewhere-else:10000000-0000-4000-8000-000000001301', '00000000-0000-4000-8000-000000001301')
  ],
  array[true, false, true, false],
  'doodle: only the couple can use their live drawing channel'
);

reset role;

select * from finish();
rollback;
