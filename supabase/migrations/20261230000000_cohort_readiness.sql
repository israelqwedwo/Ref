-- Transactional cohort readiness and shortfall tracking.
-- Verified enrolments are the source of truth; no mutable count is stored.

alter table public.cohorts
  add column ready_at timestamptz,
  add column shortfall_flag boolean not null default false,
  add column shortfall_detected_at timestamptz;

create table public.cohort_readiness_events (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts(id) on delete cascade,
  transition text not null check (
    transition in ('ready', 'reopened', 'shortfall', 'shortfall_cleared')
  ),
  verified_count integer not null check (verified_count >= 0),
  target_size integer not null check (target_size between 1 and 500),
  created_at timestamptz not null default now()
);

create index cohort_readiness_events_cohort_created_idx
  on public.cohort_readiness_events (cohort_id, created_at desc);

alter table public.cohort_readiness_events enable row level security;

create policy "programme members can view cohort readiness events"
  on public.cohort_readiness_events for select to authenticated
  using (
    exists (
      select 1
      from public.cohorts c
      join public.schools s on s.id = c.school_id
      where c.id = cohort_id
        and public.is_org_programme_member(s.organisation_id)
    )
  );

revoke all on public.cohort_readiness_events from anon, authenticated;
grant select on public.cohort_readiness_events to authenticated;

create or replace function public.refresh_cohort_readiness(p_cohort_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.cohort_status;
  v_target integer;
  v_verified integer;
  v_shortfall boolean;
  v_transition text;
begin
  select c.status, c.target_size, c.shortfall_flag
    into v_status, v_target, v_shortfall
  from public.cohorts c
  where c.id = p_cohort_id
  for update;

  if not found then
    return;
  end if;

  select count(*)::integer
    into v_verified
  from public.enrolments e
  where e.cohort_id = p_cohort_id
    and e.status = 'verified';

  if v_status = 'enrolling' and v_verified >= v_target then
    update public.cohorts
      set status = 'ready',
          ready_at = now(),
          shortfall_flag = false,
          shortfall_detected_at = null,
          updated_at = now()
    where id = p_cohort_id;
    v_transition := 'ready';
  elsif v_status = 'ready' and v_verified < v_target then
    update public.cohorts
      set status = 'enrolling',
          ready_at = null,
          updated_at = now()
    where id = p_cohort_id;
    v_transition := 'reopened';
  elsif v_status in ('scheduled', 'in_progress') and v_verified < v_target and not v_shortfall then
    update public.cohorts
      set shortfall_flag = true,
          shortfall_detected_at = now(),
          updated_at = now()
    where id = p_cohort_id;
    v_transition := 'shortfall';
  elsif v_status in ('scheduled', 'in_progress') and v_verified >= v_target and v_shortfall then
    update public.cohorts
      set shortfall_flag = false,
          shortfall_detected_at = null,
          updated_at = now()
    where id = p_cohort_id;
    v_transition := 'shortfall_cleared';
  end if;

  if v_transition is not null then
    insert into public.cohort_readiness_events (
      cohort_id, transition, verified_count, target_size
    ) values (
      p_cohort_id, v_transition, v_verified, v_target
    );
  end if;
end;
$$;

revoke all on function public.refresh_cohort_readiness(uuid) from public, anon, authenticated;

create or replace function public.refresh_cohort_readiness_from_enrolment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cohort_id uuid;
begin
  if tg_op = 'DELETE' then
    v_cohort_id := old.cohort_id;
  else
    v_cohort_id := new.cohort_id;
  end if;

  perform public.refresh_cohort_readiness(v_cohort_id);
  return null;
end;
$$;

revoke all on function public.refresh_cohort_readiness_from_enrolment() from public, anon, authenticated;

create trigger enrolments_refresh_cohort_readiness
  after insert or update or delete on public.enrolments
  for each row execute function public.refresh_cohort_readiness_from_enrolment();

create or replace function public.refresh_cohort_readiness_from_target()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.refresh_cohort_readiness(new.id);
  return null;
end;
$$;

revoke all on function public.refresh_cohort_readiness_from_target() from public, anon, authenticated;

create trigger cohorts_refresh_readiness_from_target
  after update of target_size on public.cohorts
  for each row execute function public.refresh_cohort_readiness_from_target();

comment on column public.cohorts.ready_at is
  'Timestamp when verified enrolments first met the cohort target in the current readiness cycle.';
comment on column public.cohorts.shortfall_flag is
  'Operational warning for a scheduled or in-progress cohort whose verified enrolment count is below target.';
comment on table public.cohort_readiness_events is
  'Append-only, non-PII record of cohort readiness and post-scheduling shortfall transitions.';
