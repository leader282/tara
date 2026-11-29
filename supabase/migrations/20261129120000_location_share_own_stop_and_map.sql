-- A share is a live spot on the map. Only the person who started it can stop it.
-- The pin is street-level and there is one current place, not a trail.

alter table public.location_places
  alter column latitude type numeric(9, 6),
  alter column longitude type numeric(9, 6);

create or replace function public.stop_location_share(
  p_share_id uuid
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_share public.location_shares%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  perform private.purge_expired_location_shares();

  select *
  into v_share
  from public.location_shares ls
  where ls.id = p_share_id
  for update;

  if not found or not private.is_active_couple_member(v_share.couple_id, v_user_id) then
    raise exception 'That share could not be found'
      using errcode = 'P0002';
  end if;

  if v_share.user_id <> v_user_id then
    raise exception 'Only you can stop your own share'
      using errcode = '42501';
  end if;

  update public.notification_queue nq
  set status = 'skipped',
      skipped_at = now(),
      failure_code = 'source_cancelled',
      updated_at = now()
  where nq.source_table = 'location_shares'
    and nq.source_id = v_share.id
    and nq.status = 'pending';

  delete from public.location_shares ls
  where ls.id = v_share.id;

  return v_share.id;
end;
$$;

create or replace function public.record_location_place(
  p_share_id uuid,
  p_latitude double precision,
  p_longitude double precision,
  p_place_label text default null
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_share public.location_shares%rowtype;
  v_latitude numeric(9, 6);
  v_longitude numeric(9, 6);
  v_label text;
  v_latest public.location_places%rowtype;
  v_place_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  if p_latitude is null or p_longitude is null
    or p_latitude <> p_latitude or p_longitude <> p_longitude
    or abs(p_latitude) > 90 or abs(p_longitude) > 180
  then
    raise exception 'That place could not be saved'
      using errcode = '22023';
  end if;

  v_latitude := round(p_latitude::numeric, 6);
  v_longitude := round(p_longitude::numeric, 6);

  if abs(v_latitude) > 90 or abs(v_longitude) > 180 or (v_latitude = 0 and v_longitude = 0) then
    raise exception 'That place could not be saved'
      using errcode = '22023';
  end if;

  v_label := private.clean_place_label(p_place_label);

  select *
  into v_share
  from public.location_shares ls
  where ls.id = p_share_id
  for update;

  if not found or not private.is_active_couple_member(v_share.couple_id, v_user_id) then
    raise exception 'That share could not be found'
      using errcode = 'P0002';
  end if;

  if v_share.user_id <> v_user_id then
    raise exception 'Only you can update where you are'
      using errcode = '42501';
  end if;

  if v_share.ends_at <= now() then
    perform private.purge_expired_location_shares();
    raise exception 'Sharing has ended'
      using errcode = '22023';
  end if;

  select *
  into v_latest
  from public.location_places lp
  where lp.share_id = v_share.id
  order by lp.arrived_at desc, lp.id desc
  limit 1;

  if found then
    update public.location_places lp
    set latitude = v_latitude,
        longitude = v_longitude,
        place_label = coalesce(v_label, lp.place_label)
    where lp.id = v_latest.id;

    return v_latest.id;
  end if;

  insert into public.location_places (
    share_id,
    couple_id,
    user_id,
    latitude,
    longitude,
    place_label
  )
  values (
    v_share.id,
    v_share.couple_id,
    v_share.user_id,
    v_latitude,
    v_longitude,
    v_label
  )
  returning id into v_place_id;

  return v_place_id;
end;
$$;
