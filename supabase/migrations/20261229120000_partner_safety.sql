-- Reporting and blocking a partner.
-- A report is written once and read only by the developer. A block ends the shared space and keeps
-- the two accounts from being paired again until the person who blocked lifts it.

create table public.user_reports (
  id uuid primary key default extensions.gen_random_uuid(),
  reporter_id uuid references auth.users(id) on delete set null,
  reported_id uuid references auth.users(id) on delete set null,
  couple_id uuid references public.couples(id) on delete set null,
  reason text not null,
  details text,
  created_at timestamptz not null default now(),
  constraint user_reports_reason_check
    check (reason in ('harassment', 'inappropriate_content', 'safety_concern', 'other')),
  constraint user_reports_details_length_check
    check (details is null or char_length(details) <= 1000)
);

create index user_reports_reporter_id_created_at_idx
  on public.user_reports(reporter_id, created_at desc);
create index user_reports_reported_id_idx on public.user_reports(reported_id);
create index user_reports_couple_id_idx on public.user_reports(couple_id);

alter table public.user_reports enable row level security;
revoke all on public.user_reports from anon, authenticated;
grant select, delete on public.user_reports to service_role;

create table public.user_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  -- Kept so the list still has a name after the profile stops being visible to the blocker.
  blocked_name text not null,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_not_self_check check (blocker_id <> blocked_id)
);

create index user_blocks_blocked_id_idx on public.user_blocks(blocked_id);

alter table public.user_blocks enable row level security;
revoke all on public.user_blocks from anon, authenticated;
grant select, delete on public.user_blocks to authenticated;
grant select, delete on public.user_blocks to service_role;

create policy user_blocks_select_own on public.user_blocks
  for select to authenticated
  using (blocker_id = (select auth.uid()));

create policy user_blocks_delete_own on public.user_blocks
  for delete to authenticated
  using (blocker_id = (select auth.uid()));

-- Reports the current partner, or the most recent one if the space is already closed.
create or replace function public.report_partner(
  p_reason text,
  p_details text default null,
  p_block boolean default false
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_details text := nullif(btrim(coalesce(p_details, '')), '');
  v_couple_id uuid;
  v_couple_status text;
  v_partner_id uuid;
  v_partner_name text;
begin
  if v_user_id is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  if p_reason is null
    or p_reason not in ('harassment', 'inappropriate_content', 'safety_concern', 'other') then
    raise exception 'Choose a reason for the report'
      using errcode = '22023';
  end if;

  if char_length(v_details) > 1000 then
    raise exception 'Report details must be 1000 characters or fewer'
      using errcode = '22023';
  end if;

  select c.id, c.status, other.user_id
  into v_couple_id, v_couple_status, v_partner_id
  from public.couple_members mine
  join public.couples c
    on c.id = mine.couple_id
  join public.couple_members other
    on other.couple_id = mine.couple_id
    and other.user_id <> mine.user_id
  where mine.user_id = v_user_id
  order by (c.status = 'active' and mine.status = 'active') desc, mine.joined_at desc
  limit 1;

  if v_partner_id is null then
    raise exception 'No partner to report'
      using errcode = '23514';
  end if;

  if (
    select count(*)
    from public.user_reports ur
    where ur.reporter_id = v_user_id
      and ur.created_at > now() - interval '1 day'
  ) >= 10 then
    raise exception 'Too many reports today'
      using errcode = '54000';
  end if;

  insert into public.user_reports (reporter_id, reported_id, couple_id, reason, details)
  values (v_user_id, v_partner_id, v_couple_id, p_reason, v_details);

  if not coalesce(p_block, false) then
    return false;
  end if;

  select p.display_name
  into v_partner_name
  from public.profiles p
  where p.id = v_partner_id;

  insert into public.user_blocks (blocker_id, blocked_id, blocked_name)
  values (v_user_id, v_partner_id, coalesce(v_partner_name, 'Former partner'))
  on conflict (blocker_id, blocked_id) do nothing;

  if v_couple_status = 'active' then
    perform private.archive_active_couple_for_user(v_user_id);
  end if;

  return true;
end;
$$;

revoke all on function public.report_partner(text, text, boolean) from public, anon;
grant execute on function public.report_partner(text, text, boolean) to authenticated;

-- Covers every way of joining a couple, invites included.
create or replace function private.refuse_blocked_pairing()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'active' and exists (
    select 1
    from public.couple_members cm
    join public.user_blocks ub
      on (ub.blocker_id = cm.user_id and ub.blocked_id = new.user_id)
      or (ub.blocker_id = new.user_id and ub.blocked_id = cm.user_id)
    where cm.couple_id = new.couple_id
      and cm.status = 'active'
      and cm.user_id <> new.user_id
  ) then
    raise exception 'These accounts cannot be paired'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function private.refuse_blocked_pairing() from public, anon, authenticated;

create trigger refuse_blocked_pairing
  before insert or update of status, user_id, couple_id on public.couple_members
  for each row
  execute function private.refuse_blocked_pairing();
