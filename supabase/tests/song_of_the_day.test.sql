begin;

create extension if not exists pgtap with schema extensions;

select plan(12);

-- 1401 and 1402 are a couple; 1403 is in another couple.
insert into auth.users (id)
values
  ('00000000-0000-4000-8000-000000001401'),
  ('00000000-0000-4000-8000-000000001402'),
  ('00000000-0000-4000-8000-000000001403'),
  ('00000000-0000-4000-8000-000000001404');

insert into public.couples (id, created_by, status)
values
  ('10000000-0000-4000-8000-000000001401', '00000000-0000-4000-8000-000000001401', 'active'),
  ('10000000-0000-4000-8000-000000001402', '00000000-0000-4000-8000-000000001403', 'active');

insert into public.couple_members (id, couple_id, user_id, role, status)
values
  ('20000000-0000-4000-8000-000000001401', '10000000-0000-4000-8000-000000001401', '00000000-0000-4000-8000-000000001401', 'partner', 'active'),
  ('20000000-0000-4000-8000-000000001402', '10000000-0000-4000-8000-000000001401', '00000000-0000-4000-8000-000000001402', 'partner', 'active'),
  ('20000000-0000-4000-8000-000000001403', '10000000-0000-4000-8000-000000001402', '00000000-0000-4000-8000-000000001403', 'partner', 'active'),
  ('20000000-0000-4000-8000-000000001404', '10000000-0000-4000-8000-000000001402', '00000000-0000-4000-8000-000000001404', 'partner', 'active');

insert into public.notification_preferences (user_id)
values
  ('00000000-0000-4000-8000-000000001401'),
  ('00000000-0000-4000-8000-000000001402')
on conflict (user_id) do nothing;

create or replace function pg_temp.act_as(p_user_suffix text)
returns void
language sql
as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000' || p_user_suffix, true),
         set_config('request.jwt.claim.role', 'authenticated', true);
$$;

create or replace function pg_temp.music_notifications_for(p_user_id uuid)
returns bigint
language sql
security definer
as $$
  select count(*) from public.notification_queue nq where nq.recipient_user_id = p_user_id and nq.type = 'music';
$$;

set local role authenticated;

select pg_temp.act_as('1401');

select lives_ok(
  $$ select public.share_song_of_the_day('dQw4w9WgXcQ', '  Never   Gonna Give You Up ', 'Rick Astley', 'For you') $$,
  'a partner can pick a song for today'
);

select is(
  (select count(*) from public.song_picks where user_id = '00000000-0000-4000-8000-000000001401'),
  1::bigint,
  'one pick is saved'
);

select is(
  (select title from public.song_picks where user_id = '00000000-0000-4000-8000-000000001401'),
  'Never Gonna Give You Up',
  'the title is tidied'
);

select lives_ok(
  $$ select public.share_song_of_the_day('kJQP7kiw5Fk', 'Despacito') $$,
  'picking again the same day replaces the pick'
);

select is(
  (select video_id || '|' || coalesce(note, '-') from public.song_picks where user_id = '00000000-0000-4000-8000-000000001401'),
  'kJQP7kiw5Fk|-',
  'the replacement keeps one row with the new song'
);

select is(
  pg_temp.music_notifications_for('00000000-0000-4000-8000-000000001402'),
  1::bigint,
  'the partner hears about the first pick only'
);

select throws_ok(
  $$ select public.share_song_of_the_day('bad id!', 'Song') $$,
  '22023',
  'That YouTube link could not be read',
  'a bad video id is refused'
);

select throws_ok(
  $$ select public.share_song_of_the_day('kJQP7kiw5Fk', '   ') $$,
  '22023',
  'Give the song a title',
  'a song needs a title'
);

select is(
  public.invite_partner_to_listen('Despacito'),
  'sent',
  'a partner can invite the other to listen together'
);

select is(
  public.invite_partner_to_listen('Despacito'),
  'already_invited',
  'a second invite within ten minutes is not sent again'
);

select pg_temp.act_as('1403');

select is(
  (select count(*) from public.song_picks),
  0::bigint,
  'another couple cannot see the picks'
);

select ok(
  not private.can_use_couple_channel('listen-together:10000000-0000-4000-8000-000000001401', '00000000-0000-4000-8000-000000001403'),
  'another couple cannot join the listen-together channel'
);

select * from finish();
rollback;
