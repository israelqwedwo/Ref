-- Cohort delivery: facilitator assignments, session schedule, and controlled attendance.
-- Facilitators must already hold the facilitator role in the cohort's organisation.

create table public.cohort_facilitators (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts(id) on delete cascade,
  facilitator_user_id uuid not null references public.profiles(id) on delete restrict,
  assigned_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (cohort_id, facilitator_user_id)
);

create index cohort_facilitators_user_idx
  on public.cohort_facilitators (facilitator_user_id, cohort_id);

create table public.cohort_sessions (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts(id) on delete restrict,
  title text not null check (length(trim(title)) between 2 and 160),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'completed', 'cancelled')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create index cohort_sessions_cohort_start_idx
  on public.cohort_sessions (cohort_id, starts_at);

create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.cohort_sessions(id) on delete restrict,
  student_id uuid not null references public.student_profiles(id) on delete restrict,
  status text not null check (status in ('present', 'absent', 'late', 'excused')),
  note text check (note is null or length(note) <= 500),
  marked_by uuid not null references public.profiles(id) on delete restrict,
  marked_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, student_id)
);

create index attendance_records_student_idx
  on public.attendance_records (student_id, marked_at desc);

create or replace function public.can_manage_cohort_delivery(target_cohort_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.cohorts c
    join public.schools s on s.id = c.school_id
    join public.organisation_memberships m on m.organisation_id = s.organisation_id
    where c.id = target_cohort_id
      and m.user_id = (select auth.uid())
      and m.role in ('owner', 'super_admin', 'programme_admin')
  );
$$;

create or replace function public.is_assigned_cohort_facilitator(target_cohort_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.cohort_facilitators cf
    where cf.cohort_id = target_cohort_id
      and cf.facilitator_user_id = (select auth.uid())
  );
$$;

revoke all on function public.can_manage_cohort_delivery(uuid) from public, anon;
revoke all on function public.is_assigned_cohort_facilitator(uuid) from public, anon;
grant execute on function public.can_manage_cohort_delivery(uuid) to authenticated;
grant execute on function public.is_assigned_cohort_facilitator(uuid) to authenticated;

alter table public.cohort_facilitators enable row level security;
alter table public.cohort_sessions enable row level security;
alter table public.attendance_records enable row level security;

create policy "programme managers can view cohort facilitator assignments"
  on public.cohort_facilitators for select to authenticated
  using (public.can_manage_cohort_delivery(cohort_id));

create policy "assigned facilitators can view their assignments"
  on public.cohort_facilitators for select to authenticated
  using (facilitator_user_id = (select auth.uid()));

create policy "programme managers can assign cohort facilitators"
  on public.cohort_facilitators for insert to authenticated
  with check (
    assigned_by = (select auth.uid())
    and public.can_manage_cohort_delivery(cohort_id)
    and exists (
      select 1
      from public.cohorts c
      join public.schools s on s.id = c.school_id
      join public.organisation_memberships m on m.organisation_id = s.organisation_id
      where c.id = cohort_id
        and m.user_id = facilitator_user_id
        and m.role = 'facilitator'
    )
  );

create policy "programme managers can remove cohort facilitator assignments"
  on public.cohort_facilitators for delete to authenticated
  using (public.can_manage_cohort_delivery(cohort_id));

create policy "cohort stakeholders can view sessions"
  on public.cohort_sessions for select to authenticated
  using (
    public.can_manage_cohort_delivery(cohort_id)
    or public.is_assigned_cohort_facilitator(cohort_id)
    or exists (
      select 1 from public.cohorts c
      where c.id = cohort_id and public.is_school_member(c.school_id)
    )
  );

create policy "programme managers can create cohort sessions"
  on public.cohort_sessions for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and public.can_manage_cohort_delivery(cohort_id)
  );

create policy "programme managers can update cohort sessions"
  on public.cohort_sessions for update to authenticated
  using (public.can_manage_cohort_delivery(cohort_id))
  with check (public.can_manage_cohort_delivery(cohort_id));

create policy "programme managers can delete cohort sessions"
  on public.cohort_sessions for delete to authenticated
  using (public.can_manage_cohort_delivery(cohort_id));

create policy "authorised delivery staff can view attendance"
  on public.attendance_records for select to authenticated
  using (
    public.can_access_student(student_id)
    and (
      exists (
        select 1
        from public.student_profiles sp
        where sp.id = attendance_records.student_id
          and sp.user_id = (select auth.uid())
      )
      or exists (
        select 1
        from public.cohort_sessions cs
        where cs.id = session_id
          and (
            public.can_manage_cohort_delivery(cs.cohort_id)
            or public.is_assigned_cohort_facilitator(cs.cohort_id)
            or exists (
              select 1
              from public.cohorts c
              join public.school_memberships sm on sm.school_id = c.school_id
              where c.id = cs.cohort_id
                and sm.user_id = (select auth.uid())
                and sm.role = 'school_admin'
            )
          )
      )
    )
  );

create policy "assigned facilitators and programme managers can record attendance"
  on public.attendance_records for insert to authenticated
  with check (
    marked_by = (select auth.uid())
    and public.can_access_student(student_id)
    and exists (
      select 1
      from public.cohort_sessions cs
      join public.enrolments e on e.cohort_id = cs.cohort_id
      where cs.id = session_id
        and e.student_id = attendance_records.student_id
        and e.status = 'verified'
        and (
          public.can_manage_cohort_delivery(cs.cohort_id)
          or public.is_assigned_cohort_facilitator(cs.cohort_id)
        )
    )
  );

create policy "assigned facilitators and programme managers can update attendance"
  on public.attendance_records for update to authenticated
  using (
    public.can_access_student(student_id)
    and exists (
      select 1 from public.cohort_sessions cs
      where cs.id = session_id
        and (
          public.can_manage_cohort_delivery(cs.cohort_id)
          or public.is_assigned_cohort_facilitator(cs.cohort_id)
        )
    )
  )
  with check (
    marked_by = (select auth.uid())
    and public.can_access_student(student_id)
    and exists (
      select 1
      from public.cohort_sessions cs
      join public.enrolments e on e.cohort_id = cs.cohort_id
      where cs.id = session_id
        and e.student_id = attendance_records.student_id
        and e.status = 'verified'
        and (
          public.can_manage_cohort_delivery(cs.cohort_id)
          or public.is_assigned_cohort_facilitator(cs.cohort_id)
        )
    )
  );

revoke all on public.cohort_facilitators, public.cohort_sessions, public.attendance_records
  from anon, authenticated;

grant select, insert, delete on public.cohort_facilitators to authenticated;
grant select, insert, update, delete on public.cohort_sessions to authenticated;
grant select, insert on public.attendance_records to authenticated;
grant update (status, note, marked_by, marked_at, updated_at)
  on public.attendance_records to authenticated;

comment on table public.cohort_facilitators is
  'Facilitators assigned to a cohort; assignment is restricted to facilitators already registered in the owning organisation.';
comment on table public.cohort_sessions is
  'Scheduled delivery sessions for a cohort.';
comment on table public.attendance_records is
  'Attendance for verified students only; visible to assigned facilitators, programme managers, school administrators, and the student concerned.';


-- Facilitators may access only the verified students in cohorts to which
-- they are explicitly assigned. School staff remain excluded from student PII.
create or replace function public.can_access_student(target_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.student_profiles sp
    where sp.id = target_student_id
      and sp.user_id = (select auth.uid())
  )
  or exists (
    select 1
    from public.enrolments e
    join public.cohorts c on c.id = e.cohort_id
    join public.schools s on s.id = c.school_id
    where e.student_id = target_student_id
      and (
        exists (
          select 1
          from public.school_memberships sm
          where sm.school_id = s.id
            and sm.user_id = (select auth.uid())
            and sm.role = 'school_admin'
        )
        or public.is_org_programme_member(s.organisation_id)
        or (
          e.status = 'verified'
          and public.is_assigned_cohort_facilitator(c.id)
        )
      )
  );
$$;
