begin;

create extension if not exists pgtap with schema extensions;

select plan(5);

insert into auth.users (id)
values
  ('00000000-0000-4000-8000-000000000a01'),
  ('00000000-0000-4000-8000-000000000a02');

insert into public.couples (id, created_by, status)
values ('10000000-0000-4000-8000-000000000a01', '00000000-0000-4000-8000-000000000a01', 'active');

insert into public.couple_members (id, couple_id, user_id, role, status)
values
  ('20000000-0000-4000-8000-000000000a01', '10000000-0000-4000-8000-000000000a01', '00000000-0000-4000-8000-000000000a01', 'partner', 'active'),
  ('20000000-0000-4000-8000-000000000a02', '10000000-0000-4000-8000-000000000a01', '00000000-0000-4000-8000-000000000a02', 'partner', 'active');

select ok(
  (select count(*) from public.ritual_templates where is_active and input_type in ('text', 'text_or_photo')) >= 120,
  'ritual library: ships at least 120 active daily rituals'
);

select is(
  (
    select count(*)
    from public.ritual_templates
    where is_active
      and category not in (
        'daily_checkin', 'gratitude', 'parallel_moment', 'memory', 'grounding',
        'playful', 'connection', 'reflection', 'care', 'dreams'
      )
  ),
  0::bigint,
  'ritual library: every active category has a label in the app'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000a01', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select public.ensure_daily_ritual(((now() at time zone 'utc')::date + day_offset))
from generate_series(-7, 7) as day_offset;

reset role;

select is(
  (
    select count(distinct ritual_template_id)
    from public.couple_rituals
    where couple_id = '10000000-0000-4000-8000-000000000a01'
  ),
  15::bigint,
  'ritual library: fifteen days in a row never repeat a ritual'
);

select is(
  (
    select count(*)
    from public.couple_rituals cr
    join public.ritual_templates rt on rt.id = cr.ritual_template_id
    where cr.couple_id = '10000000-0000-4000-8000-000000000a01'
      and mod(cr.scheduled_for - date '2026-01-01', 7) = 0
      and rt.category <> 'parallel_moment'
  ),
  0::bigint,
  'ritual library: the weekly rhythm puts a together-apart ritual on its day'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000a02', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select is(
  (select couple_ritual_id from public.ensure_daily_ritual((now() at time zone 'utc')::date)),
  (
    select id
    from public.couple_rituals
    where couple_id = '10000000-0000-4000-8000-000000000a01'
      and scheduled_for = (now() at time zone 'utc')::date
  ),
  'ritual library: both partners get the same ritual for the day'
);

reset role;

select * from finish();
rollback;
