-- Production account lifecycle.
-- The deletion worker runs every hour and deletes due accounts, including the files that
-- person uploaded. A data export is a JSON copy of what that person wrote, saved on their phone.

-- Files can't be removed from SQL. Queue the deleting person's uploads so prune-couple-history
-- can finish any object the deletion worker doesn't remove itself.
create or replace function public.queue_user_media_cleanup(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_queued integer;
begin
  if p_user_id is null then
    raise exception 'A user id is required'
      using errcode = '22023';
  end if;

  insert into private.storage_cleanup_queue (storage_path)
  select ma.storage_path
  from public.media_assets ma
  where ma.owner_id = p_user_id
  on conflict (storage_path) do nothing;
  get diagnostics v_queued = row_count;

  return v_queued;
end;
$$;

revoke all on function public.queue_user_media_cleanup(uuid) from public, anon, authenticated;
grant execute on function public.queue_user_media_cleanup(uuid) to service_role;

-- Runs once an hour. Due requests are the ones whose 7-day wait has passed. Like the other
-- jobs, this reads the 'project_url' and 'cron_secret' Vault secrets and does nothing until
-- both exist.
select cron.schedule(
  'process-account-deletion-requests',
  '20 * * * *',
  $$
  select net.http_post(
    url := project_url.decrypted_secret || '/functions/v1/process-account-deletion-requests',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', cron_secret.decrypted_secret
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  )
  from vault.decrypted_secrets as project_url
  cross join vault.decrypted_secrets as cron_secret
  where project_url.name = 'project_url'
    and cron_secret.name = 'cron_secret';
  $$
);

-- What the signed-in person wrote. Partner answers, partner photos, and hidden game state
-- stay out. Photos and videos are listed by type only; the files themselves are not in the JSON.
create or replace function public.build_my_data_export()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  return jsonb_build_object(
    'exported_at', now(),
    'about',
    'This file is what you wrote in Tara. Photos and videos are not included. They are deleted when your account is deleted.',
    'profile', (
      select to_jsonb(p)
      from public.profiles p
      where p.id = v_user_id
    ),
    'settings', (
      select to_jsonb(s)
      from public.user_settings s
      where s.user_id = v_user_id
    ),
    'pulses', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'type', pe.type,
          'message', pe.optional_message,
          'created_at', pe.created_at
        )
        order by pe.created_at
      )
      from public.presence_events pe
      where pe.sender_id = v_user_id
    ), '[]'::jsonb),
    'ritual_answers', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'text', rc.text_response,
          'created_at', rc.created_at
        )
        order by rc.created_at
      )
      from public.ritual_completions rc
      where rc.user_id = v_user_id
    ), '[]'::jsonb),
    'capsules', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'title', mc.title,
          'note', mcc.note,
          'unlock_at', mc.unlock_at,
          'created_at', mc.created_at
        )
        order by mc.created_at
      )
      from public.memory_capsules mc
      left join public.memory_capsule_contents mcc on mcc.capsule_id = mc.id
      where mc.creator_id = v_user_id
    ), '[]'::jsonb),
    'map_notes', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'body', ln.body,
          'place_label', ln.place_label,
          'latitude', ln.latitude,
          'longitude', ln.longitude,
          'created_at', ln.created_at
        )
        order by ln.created_at
      )
      from public.location_notes ln
      where ln.user_id = v_user_id
    ), '[]'::jsonb),
    'location_shares', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'started_at', ls.started_at,
          'ends_at', ls.ends_at,
          'latitude', lp.latitude,
          'longitude', lp.longitude,
          'place_label', lp.place_label
        )
        order by ls.started_at
      )
      from public.location_shares ls
      left join public.location_places lp on lp.share_id = ls.id
      where ls.user_id = v_user_id
    ), '[]'::jsonb),
    'game_answers', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'game_type', gs.game_type,
          'answer', ga.answer,
          'created_at', ga.created_at
        )
        order by ga.created_at
      )
      from public.game_answers ga
      join public.game_sessions gs on gs.id = ga.game_session_id
      where ga.user_id = v_user_id
    ), '[]'::jsonb),
    'uploads', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'media_type', ma.media_type,
          'created_at', ma.created_at
        )
        order by ma.created_at
      )
      from public.media_assets ma
      where ma.owner_id = v_user_id
        and ma.upload_status = 'uploaded'
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.build_my_data_export() from public, anon;
grant execute on function public.build_my_data_export() to authenticated;

create or replace function public.complete_data_export_request(p_request_id uuid)
returns public.data_export_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_request public.data_export_requests%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  update public.data_export_requests der
  set
    status = 'completed',
    completed_at = now(),
    failed_at = null,
    failure_message = null
  where der.id = p_request_id
    and der.user_id = v_user_id
    and der.status in ('requested', 'processing')
  returning * into v_request;

  if not found then
    raise exception 'Export request not found'
      using errcode = 'P0001';
  end if;

  return v_request;
end;
$$;

create or replace function public.fail_data_export_request(
  p_request_id uuid,
  p_message text default null
)
returns public.data_export_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_request public.data_export_requests%rowtype;
  v_message text := left(
    coalesce(nullif(btrim(p_message), ''), 'Export failed on the device.'),
    200
  );
begin
  if v_user_id is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  update public.data_export_requests der
  set
    status = 'failed',
    failed_at = now(),
    failure_message = v_message
  where der.id = p_request_id
    and der.user_id = v_user_id
    and der.status in ('requested', 'processing')
  returning * into v_request;

  if not found then
    raise exception 'Export request not found'
      using errcode = 'P0001';
  end if;

  return v_request;
end;
$$;

revoke all on function public.complete_data_export_request(uuid) from public, anon;
revoke all on function public.fail_data_export_request(uuid, text) from public, anon;
grant execute on function public.complete_data_export_request(uuid) to authenticated;
grant execute on function public.fail_data_export_request(uuid, text) to authenticated;
