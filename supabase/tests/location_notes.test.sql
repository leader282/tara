begin;

create extension if not exists pgtap with schema extensions;

select plan(16);

-- 1301 and 1302 are a couple; 1303 and 1304 are another couple.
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

create or replace function pg_temp.act_as(p_user_suffix text)
returns void
language sql
as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000' || p_user_suffix, true),
         set_config('request.jwt.claim.role', 'authenticated', true);
$$;

set local role authenticated;
select pg_temp.act_as('1301');

select set_config(
  'test.note_id',
  public.drop_location_note('  At the   bus stand ', 12.97161234, 77.59461234, 'Ashok Nagar')::text,
  true
);

select is(
  (select body from public.location_notes where id = current_setting('test.note_id')::uuid),
  'At the bus stand',
  'notes: the message is trimmed'
);

select is(
  (
    select array[latitude, longitude]
    from public.location_notes
    where id = current_setting('test.note_id')::uuid
  ),
  array[12.971612, 77.594612]::numeric[],
  'notes: the pin is kept at street level'
);

select is(
  (select place_label from public.location_notes where id = current_setting('test.note_id')::uuid),
  'Ashok Nagar',
  'notes: the neighborhood name is kept'
);

select throws_ok(
  $$ select public.drop_location_note('   ', 12.97, 77.59) $$,
  '22023',
  'Write a short note, up to 120 characters',
  'notes: an empty note is refused'
);

select throws_ok(
  $$ select public.drop_location_note(repeat('a', 121), 12.97, 77.59) $$,
  '22023',
  'Write a short note, up to 120 characters',
  'notes: a long note is refused'
);

select throws_ok(
  $$ select public.drop_location_note('Here', 0, 0) $$,
  '22023',
  'That place could not be saved',
  'notes: a note needs a real place'
);

reset role;

select is(
  (
    select array[nq.type, nq.data::text, nq.body]
    from public.notification_queue nq
    where nq.source_id = current_setting('test.note_id')::uuid
  ),
  array['location_note', '{"type": "location_note"}', 'Open Tara to see where.'],
  'notes: the partner is told, without the message or the place'
);

set local role authenticated;
select pg_temp.act_as('1302');

select is(
  (select count(*) from public.location_notes),
  1::bigint,
  'notes: the partner sees the note'
);

select throws_ok(
  format('select public.delete_location_note(%L)', current_setting('test.note_id')),
  '42501',
  'Only you can delete your own note',
  'notes: the partner cannot delete it'
);

select pg_temp.act_as('1303');

select is(
  (select count(*) from public.location_notes),
  0::bigint,
  'notes: another couple sees nothing'
);

select throws_ok(
  format('select public.delete_location_note(%L)', current_setting('test.note_id')),
  'P0002',
  'That note could not be found',
  'notes: another couple cannot delete it'
);

select throws_ok(
  $$
    insert into public.location_notes (couple_id, user_id, body, latitude, longitude)
    values (
      '10000000-0000-4000-8000-000000001302',
      '00000000-0000-4000-8000-000000001303',
      'Hi',
      12.97,
      77.59
    )
  $$,
  '42501',
  'permission denied for table location_notes',
  'notes: a note cannot be written directly'
);

reset role;

update public.location_notes
set created_at = now() - interval '8 days'
where id = current_setting('test.note_id')::uuid;

set local role authenticated;
select pg_temp.act_as('1302');

select is(
  (select count(*) from public.location_notes),
  0::bigint,
  'notes: a note older than a week is hidden'
);

reset role;

select private.purge_old_location_notes();

select is(
  (select count(*) from public.location_notes where couple_id = '10000000-0000-4000-8000-000000001301'),
  0::bigint,
  'notes: a note older than a week is deleted'
);

set local role authenticated;
select pg_temp.act_as('1301');

select set_config(
  'test.second_note_id',
  public.drop_location_note('Reached', 12.98, 77.6)::text,
  true
);

select is(
  public.delete_location_note(current_setting('test.second_note_id')::uuid)::text,
  current_setting('test.second_note_id'),
  'notes: you can delete your own note'
);

reset role;

select is(
  (
    select nq.status
    from public.notification_queue nq
    where nq.source_id = current_setting('test.second_note_id')::uuid
  ),
  'skipped',
  'notes: deleting a note drops its unsent notification'
);

select * from finish();

rollback;
