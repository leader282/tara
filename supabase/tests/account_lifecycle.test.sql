begin;

create extension if not exists pgtap with schema extensions;

select plan(8);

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
  ('00000000-0000-4000-8000-000000000801'),
  ('00000000-0000-4000-8000-000000000802');

insert into public.couples (id, created_by, status)
values ('10000000-0000-4000-8000-000000000801', '00000000-0000-4000-8000-000000000801', 'active');

insert into public.couple_members (id, couple_id, user_id, role, status)
values
  ('20000000-0000-4000-8000-000000000801', '10000000-0000-4000-8000-000000000801', '00000000-0000-4000-8000-000000000801', 'partner', 'active'),
  ('20000000-0000-4000-8000-000000000802', '10000000-0000-4000-8000-000000000801', '00000000-0000-4000-8000-000000000802', 'partner', 'active');

insert into public.media_assets (id, couple_id, owner_id, storage_path, media_type, mime_type, size_bytes, purpose, upload_status, uploaded_at)
values
  ('50000000-0000-4000-8000-000000000801', '10000000-0000-4000-8000-000000000801', '00000000-0000-4000-8000-000000000801', 'lifecycle/801.jpg', 'image', 'image/jpeg', 1000, 'attachment', 'uploaded', now()),
  ('50000000-0000-4000-8000-000000000802', '10000000-0000-4000-8000-000000000801', '00000000-0000-4000-8000-000000000802', 'lifecycle/802.jpg', 'image', 'image/jpeg', 1000, 'attachment', 'uploaded', now());

insert into public.ritual_templates (id, title, description, category, prompt, input_type, is_active)
values
  ('30000000-0000-4000-8000-000000000801', 'Lifecycle template', 'Export test', 'daily_checkin', 'How are you?', 'text', true);

insert into public.couple_rituals (id, couple_id, ritual_template_id, scheduled_for, status)
values
  ('40000000-0000-4000-8000-000000000801', '10000000-0000-4000-8000-000000000801', '30000000-0000-4000-8000-000000000801', current_date, 'scheduled');

insert into public.ritual_completions (id, couple_ritual_id, user_id, text_response)
values
  ('60000000-0000-4000-8000-000000000801', '40000000-0000-4000-8000-000000000801', '00000000-0000-4000-8000-000000000801', 'My export answer'),
  ('60000000-0000-4000-8000-000000000802', '40000000-0000-4000-8000-000000000801', '00000000-0000-4000-8000-000000000802', 'Partner secret answer');

insert into public.data_export_requests (id, user_id, status, requested_at)
values
  ('70000000-0000-4000-8000-000000000801', '00000000-0000-4000-8000-000000000801', 'requested', now());

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000801', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select ok(
  pg_temp.throws_sqlstate(
    $sql$ select public.queue_user_media_cleanup('00000000-0000-4000-8000-000000000801') $sql$,
    '42501'
  ),
  'account lifecycle: a signed-in person cannot queue storage deletion'
);

reset role;
set local role service_role;

select is(
  public.queue_user_media_cleanup('00000000-0000-4000-8000-000000000801'),
  1,
  'account lifecycle: the deletion worker queues only that person''s file'
);

reset role;

select is(
  (select string_agg(storage_path, ',' order by storage_path) from private.storage_cleanup_queue where storage_path like 'lifecycle/%'),
  'lifecycle/801.jpg',
  'account lifecycle: the partner''s file stays out of the queue'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000801', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select ok(
  position('My export answer' in public.build_my_data_export()::text) > 0,
  'account lifecycle: an export includes your own ritual answer'
);

select ok(
  position('Partner secret answer' in public.build_my_data_export()::text) = 0,
  'account lifecycle: an export leaves out your partner''s ritual answer'
);

select is(
  (select status from public.complete_data_export_request('70000000-0000-4000-8000-000000000801')),
  'completed',
  'account lifecycle: you can mark your own export completed'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000802', true);
select set_config('request.jwt.claim.role', 'authenticated', true);

select ok(
  pg_temp.throws_sqlstate(
    $sql$ select public.complete_data_export_request('70000000-0000-4000-8000-000000000801') $sql$,
    'P0001'
  ),
  'account lifecycle: your partner cannot complete your export'
);

reset role;
set local role anon;

select ok(
  pg_temp.throws_sqlstate(
    $sql$ select public.build_my_data_export() $sql$,
    '42501'
  ),
  'account lifecycle: an anonymous caller cannot export data'
);

select * from finish();
rollback;
