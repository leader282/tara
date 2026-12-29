begin;

create extension if not exists pgtap with schema extensions;

select plan(12);

create or replace function pg_temp.throws_sqlstate(p_sql text, p_expected_sqlstate text)
returns boolean
language plpgsql
as $$
begin
  execute p_sql;
  return false;
exception
  when others then
    return sqlstate = p_expected_sqlstate;
end;
$$;

insert into auth.users (id)
values
  ('00000000-0000-4000-8000-000000000901'),
  ('00000000-0000-4000-8000-000000000902'),
  ('00000000-0000-4000-8000-000000000903');

insert into public.profiles (id, display_name)
values
  ('00000000-0000-4000-8000-000000000901', 'Asha'),
  ('00000000-0000-4000-8000-000000000902', 'Ravi')
on conflict (id) do update set display_name = excluded.display_name;

insert into public.couples (id, created_by, status)
values ('10000000-0000-4000-8000-000000000901', '00000000-0000-4000-8000-000000000901', 'active');

insert into public.couple_members (couple_id, user_id, role, status)
values
  ('10000000-0000-4000-8000-000000000901', '00000000-0000-4000-8000-000000000901', 'partner', 'active'),
  ('10000000-0000-4000-8000-000000000901', '00000000-0000-4000-8000-000000000902', 'partner', 'active');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000903', true);

select ok(
  pg_temp.throws_sqlstate($sql$ select public.report_partner('other') $sql$, '23514'),
  'partner safety: someone without a partner has nobody to report'
);

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000901', true);

select ok(
  pg_temp.throws_sqlstate($sql$ select public.report_partner('nonsense') $sql$, '22023'),
  'partner safety: the reason must be a known one'
);

select is(
  public.report_partner('harassment', '  unkind notes  '),
  false,
  'partner safety: a report alone does not block'
);

select ok(
  pg_temp.throws_sqlstate($sql$ select * from public.user_reports $sql$, '42501'),
  'partner safety: reports cannot be read from the app'
);

reset role;

select is(
  (select array[reporter_id::text, reported_id::text, details] from public.user_reports),
  array['00000000-0000-4000-8000-000000000901', '00000000-0000-4000-8000-000000000902', 'unkind notes'],
  'partner safety: the report names the partner and keeps the trimmed details'
);

set local role authenticated;

select is(
  public.report_partner('safety_concern', null, true),
  true,
  'partner safety: report and block'
);

select is(
  (select blocked_name from public.user_blocks),
  'Ravi',
  'partner safety: the blocker sees who they blocked'
);

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000902', true);

select is(
  (select count(*) from public.user_blocks),
  0::bigint,
  'partner safety: the blocked person cannot see the block'
);

reset role;

select is(
  (select status from public.couples where id = '10000000-0000-4000-8000-000000000901'),
  'archived',
  'partner safety: blocking closes the shared space'
);

insert into public.couples (id, created_by, status)
values ('10000000-0000-4000-8000-000000000902', '00000000-0000-4000-8000-000000000902', 'active');

insert into public.couple_members (couple_id, user_id, role, status)
values ('10000000-0000-4000-8000-000000000902', '00000000-0000-4000-8000-000000000902', 'partner', 'active');

select ok(
  pg_temp.throws_sqlstate(
    $sql$
      insert into public.couple_members (couple_id, user_id, role, status)
      values ('10000000-0000-4000-8000-000000000902', '00000000-0000-4000-8000-000000000901', 'partner', 'active')
    $sql$,
    '42501'
  ),
  'partner safety: blocked accounts cannot be paired again'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000901', true);

delete from public.user_blocks;

select is(
  (select count(*) from public.user_blocks),
  0::bigint,
  'partner safety: the blocker can lift the block'
);

reset role;

select lives_ok(
  $sql$
    insert into public.couple_members (couple_id, user_id, role, status)
    values ('10000000-0000-4000-8000-000000000902', '00000000-0000-4000-8000-000000000901', 'partner', 'active')
  $sql$,
  'partner safety: pairing works again after unblocking'
);

select * from finish();

rollback;
