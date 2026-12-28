-- Enforce cohort lifecycle transitions inside PostgreSQL.
-- Tenant users may create cohorts, but status changes go through guarded RPCs;
-- readiness transitions remain exclusively trigger-driven.

revoke insert, update, delete on public.cohorts from authenticated;
grant insert (school_id, trade_id, title, target_size, created_by)
  on public.cohorts to authenticated;

create or replace function public.open_cohort_for_applications(p_cohort_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.cohort_status;
  v_application_status public.school_application_status;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select c.status, s.application_status
    into v_status, v_application_status
  from public.cohorts c
  join public.schools s on s.id = c.school_id
  where c.id = p_cohort_id
  for update of c;

  if not found or v_status <> 'draft' or v_application_status <> 'approved' then
    raise exception 'Only draft cohorts for approved schools can be opened' using errcode = '23514';
  end if;

  if not exists (
    select 1
    from public.cohorts c
    join public.schools s on s.id = c.school_id
    join public.organisation_memberships m on m.organisation_id = s.organisation_id
    where c.id = p_cohort_id
      and m.user_id = (select auth.uid())
      and m.role in ('owner', 'super_admin', 'programme_admin')
  ) then
    raise exception 'Not authorised to open this cohort' using errcode = '42501';
  end if;

  update public.cohorts
    set status = 'enrolling', updated_at = now()
  where id = p_cohort_id;
end;
$$;

create or replace function public.schedule_cohort(
  p_cohort_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.cohort_status;
  v_application_status public.school_application_status;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_starts_at is null or p_ends_at is null
     or p_starts_at <= now() or p_ends_at <= p_starts_at then
    raise exception 'A future start and later end time are required' using errcode = '22007';
  end if;

  select c.status, s.application_status
    into v_status, v_application_status
  from public.cohorts c
  join public.schools s on s.id = c.school_id
  where c.id = p_cohort_id
  for update of c;

  if not found or v_status <> 'ready' or v_application_status <> 'approved' then
    raise exception 'Only ready cohorts for approved schools can be scheduled' using errcode = '23514';
  end if;

  if not exists (
    select 1
    from public.cohorts c
    join public.schools s on s.id = c.school_id
    join public.organisation_memberships m on m.organisation_id = s.organisation_id
    where c.id = p_cohort_id
      and m.user_id = (select auth.uid())
      and m.role in ('owner', 'super_admin', 'programme_admin')
  ) then
    raise exception 'Not authorised to schedule this cohort' using errcode = '42501';
  end if;

  update public.cohorts
    set status = 'scheduled',
        starts_at = p_starts_at,
        ends_at = p_ends_at,
        updated_at = now()
  where id = p_cohort_id;
end;
$$;

revoke all on function public.open_cohort_for_applications(uuid) from public, anon;
revoke all on function public.schedule_cohort(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.open_cohort_for_applications(uuid) to authenticated;
grant execute on function public.schedule_cohort(uuid, timestamptz, timestamptz) to authenticated;

comment on function public.open_cohort_for_applications(uuid) is
  'Opens a draft cohort only for an approved school and an authorised organisation manager.';
comment on function public.schedule_cohort(uuid, timestamptz, timestamptz) is
  'Schedules a ready cohort only for an approved school and an authorised organisation manager.';

-- Database-side insert guard: only an organisation manager may create a cohort
-- for an approved school, using an active catalogue trade, attributed to self.
drop policy if exists "organisation members can manage cohorts" on public.cohorts;

create policy "organisation members can manage cohorts"
  on public.cohorts for all to authenticated
  using (
    exists (
      select 1
      from public.schools s
      join public.organisation_memberships m on m.organisation_id = s.organisation_id
      where s.id = school_id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'super_admin', 'programme_admin')
    )
  )
  with check (
    created_by = (select auth.uid())
    and status = 'draft'
    and starts_at is null
    and ends_at is null
    and ready_at is null
    and shortfall_flag = false
    and shortfall_detected_at is null
    and exists (
      select 1
      from public.schools s
      join public.organisation_memberships m on m.organisation_id = s.organisation_id
      where s.id = school_id
        and s.application_status = 'approved'
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'super_admin', 'programme_admin')
    )
    and exists (
      select 1 from public.trades t
      where t.id = trade_id and t.is_active
    )
  );
