begin;

create extension if not exists pgtap with schema extensions;

select plan(43);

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

create or replace function pg_temp.act_as(p_user_suffix text)
returns void
language sql
as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000' || p_user_suffix, true),
         set_config('request.jwt.claim.role', 'authenticated', true);
$$;

set local role authenticated;
select pg_temp.act_as('1201');

select throws_ok(
  $$ select * from public.start_location_share(15) $$,
  '22023',
  'Choose 1 hour, 2 hours, or until you stop',
  'where: a share is 1 hour, 2 hours, or until they stop'
);

select set_config(
  'test.share_id',
  (select share_id::text from public.start_location_share(120)),
  true
);

select is(
  (
    select (extract(epoch from (ls.ends_at - ls.started_at)) / 60)::integer
    from public.location_shares ls
  ),
  120,
  'where: a two hour share ends two hours later'
);

select is(
  (select share_id::text from public.start_location_share(60)),
  current_setting('test.share_id'),
  'where: starting again keeps the share already going'
);

reset role;

select is(
  (
    select nq.data
    from public.notification_queue nq
    where nq.source_id = current_setting('test.share_id')::uuid
  ),
  '{"type":"location_share"}'::jsonb,
  'where: the invitation carries no place'
);

select is(
  (
    select nq.title
    from public.notification_queue nq
    where nq.source_id = current_setting('test.share_id')::uuid
  ),
  'Your partner is sharing where they are',
  'where: the invitation names the share, not a coordinate'
);

select ok(
  (
    select position('19.' in nq.title || nq.body || nq.data::text) = 0
    from public.notification_queue nq
    where nq.source_id = current_setting('test.share_id')::uuid
  ),
  'where: the invitation text has no coordinates'
);

set local role authenticated;
select pg_temp.act_as('1202');

select is(
  (select count(*) from public.location_shares),
  1::bigint,
  'where: a partner can see a share that is still going'
);

select pg_temp.act_as('1203');

select is(
  (select count(*) from public.location_shares),
  0::bigint,
  'where: another couple cannot see the share'
);

select throws_ok(
  format('select public.stop_location_share(%L)', current_setting('test.share_id')),
  'P0002',
  'That share could not be found',
  'where: another couple cannot stop the share'
);

select throws_ok(
  format(
    'select public.record_location_place(%L, 19.076, 72.8777, %L)',
    current_setting('test.share_id'),
    'Bandra West'
  ),
  'P0002',
  'That share could not be found',
  'where: another couple cannot add a place'
);

select pg_temp.act_as('1201');

select lives_ok(
  format(
    'select public.record_location_place(%L, 19.076, 72.8777, %L)',
    current_setting('test.share_id'),
    'Bandra West'
  ),
  'where: the person sharing can save a place'
);

select is(
  (select latitude = 19.076000 from public.location_places),
  true,
  'where: latitude is stored at street level'
);

select is(
  (select longitude = 72.877700 from public.location_places),
  true,
  'where: longitude is stored at street level'
);

select is(
  (select place_label from public.location_places),
  'Bandra West',
  'where: a neighborhood name is kept'
);

select lives_ok(
  format(
    'select public.record_location_place(%L, 19.084, 72.881, %L)',
    current_setting('test.share_id'),
    'Bandra West'
  ),
  'where: a later fix in the same area is accepted'
);

select is(
  (select count(*) from public.location_places),
  1::bigint,
  'where: moving does not leave a second pin'
);

select is(
  (select latitude = 19.084000 from public.location_places),
  true,
  'where: the pin moves to the latest fix'
);

select lives_ok(
  format(
    'select public.record_location_place(%L, 19.2, 73.1, %L)',
    current_setting('test.share_id'),
    'Andheri'
  ),
  'where: a clearly different place updates the same pin'
);

select is(
  (select count(*) from public.location_places),
  1::bigint,
  'where: a new place does not become a trail'
);

select is(
  (select place_label from public.location_places),
  'Andheri',
  'where: the neighborhood name follows the pin'
);

reset role;

update public.location_places
set arrived_at = now() - interval '11 minutes'
where user_id = '00000000-0000-4000-8000-000000001201';

set local role authenticated;
select pg_temp.act_as('1201');

select lives_ok(
  format(
    'select public.record_location_place(%L, 19.2, 73.1, %L)',
    current_setting('test.share_id'),
    '221 Baker Street'
  ),
  'where: a fix with a street number is still saved'
);

select is(
  (select count(*) from public.location_places),
  1::bigint,
  'where: that fix still does not add a trail'
);

select ok(
  (
    select place_label = 'Andheri'
    from public.location_places
  ),
  'where: a label with a street number is dropped'
);

select pg_temp.act_as('1202');

select is(
  (select count(*) from public.location_places),
  1::bigint,
  'where: a partner can see the pin while the share is going'
);

select throws_ok(
  format(
    'select public.record_location_place(%L, 18.9, 72.8, %L)',
    current_setting('test.share_id'),
    'Dadar'
  ),
  '42501',
  'Only you can update where you are',
  'where: a partner cannot add a place to someone else''s share'
);

reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000001201', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

do $$
declare
  i integer;
  v_share uuid := current_setting('test.share_id')::uuid;
begin
  for i in 1..8 loop
    update public.location_places
    set arrived_at = now() - interval '11 minutes'
    where share_id = v_share;

    perform public.record_location_place(v_share, 10 + i, 20 + i, 'Park');
  end loop;
end;
$$;

select is(
  (select count(*) from public.location_places where share_id = current_setting('test.share_id')::uuid),
  1::bigint,
  'where: repeated fixes keep a single pin'
);

select is(
  (select latitude = 18 from public.location_places where share_id = current_setting('test.share_id')::uuid),
  true,
  'where: the pin is the latest fix'
);

set local role authenticated;
select pg_temp.act_as('1202');

select throws_ok(
  format('select public.stop_location_share(%L)', current_setting('test.share_id')),
  '42501',
  'Only you can stop your own share',
  'where: a partner cannot stop the share'
);

select pg_temp.act_as('1201');

select lives_ok(
  format('select public.stop_location_share(%L)', current_setting('test.share_id')),
  'where: the person sharing can stop it'
);

select is(
  (select count(*) from public.location_shares),
  0::bigint,
  'where: stopping hides the share immediately'
);

reset role;

select is(
  (select count(*) from public.location_places),
  0::bigint,
  'where: stopping deletes the places'
);

select is(
  (
    select count(*)
    from public.notification_queue nq
    where nq.source_id = current_setting('test.share_id')::uuid
      and nq.status = 'pending'
  ),
  0::bigint,
  'where: stopping drops an invitation that has not been sent'
);

set local role authenticated;
select pg_temp.act_as('1202');

update public.notification_preferences
set location_enabled = false
where user_id = '00000000-0000-4000-8000-000000001202';

select pg_temp.act_as('1201');

select set_config(
  'test.muted_share_id',
  (select share_id::text from public.start_location_share(60)),
  true
);

reset role;

select is(
  (
    select count(*)
    from public.notification_queue nq
    where nq.source_id = current_setting('test.muted_share_id')::uuid
  ),
  0::bigint,
  'where: a muted partner is not invited'
);

update public.location_shares
set started_at = now() - interval '2 hours',
    ends_at = now() - interval '1 minute'
where id = current_setting('test.muted_share_id')::uuid;

set local role authenticated;
select pg_temp.act_as('1202');

select is(
  (select count(*) from public.location_shares),
  0::bigint,
  'where: an ended share is invisible before it is deleted'
);

select lives_ok(
  $$ select public.purge_expired_location_shares() $$,
  'where: opening the app can delete ended shares'
);

reset role;

select is(
  (select count(*) from public.location_shares),
  0::bigint,
  'where: an ended share is deleted, places included'
);

set local role authenticated;
select pg_temp.act_as('1201');

select throws_ok(
  $$ select * from public.start_location_share(300) $$,
  '22023',
  'Choose 1 hour, 2 hours, or until you stop',
  'where: five hours is not a share length'
);

select set_config(
  'test.open_share_id',
  (select share_id::text from public.start_location_share(null)),
  true
);

select ok(
  (
    select ends_at is null
    from public.location_shares
    where id = current_setting('test.open_share_id')::uuid
  ),
  'where: until I stop does not pick an end time'
);

reset role;

update public.location_shares
set started_at = now() - interval '6 hours'
where id = current_setting('test.open_share_id')::uuid;

set local role authenticated;
select pg_temp.act_as('1202');

select is(
  (select count(*) from public.location_shares),
  1::bigint,
  'where: until I stop is still visible after five hours'
);

select lives_ok(
  $$ select public.purge_expired_location_shares() $$,
  'where: purging leaves a share that runs until someone stops it'
);

reset role;

select is(
  (select count(*) from public.location_shares),
  1::bigint,
  'where: an open share is not deleted on its own'
);

set local role authenticated;
select pg_temp.act_as('1201');

select throws_ok(
  $$
    insert into public.location_shares (couple_id, user_id, ends_at)
    values (
      '10000000-0000-4000-8000-000000001201',
      '00000000-0000-4000-8000-000000001201',
      now() + interval '1 hour'
    )
  $$,
  '42501',
  'permission denied for table location_shares',
  'where: a share cannot be written directly'
);

reset role;
set local role anon;

select throws_ok(
  $$ select * from public.start_location_share(60) $$,
  '42501',
  'permission denied for function start_location_share',
  'where: someone signed out cannot start a share'
);

select * from finish();

rollback;
