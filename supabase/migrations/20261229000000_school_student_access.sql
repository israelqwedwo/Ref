-- Narrow student-identifiable data access at school level.
-- School staff may continue to see school/cohort operational summaries, but
-- only school_admin memberships can access student profiles and enrolment PII.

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
      )
  );
$$;

comment on function public.can_access_student(uuid) is
  'Allows students to access their own records, school_admin members to access their school records, and authorised organisation programme roles to access records in their organisation. School_staff do not receive student PII access.';

-- Signed-in students with a provisioned student profile may browse only cohorts
-- that are currently accepting applications. This reveals no applicant records.
create policy "students can view cohorts accepting applications"
  on public.cohorts for select to authenticated
  using (
    status = 'enrolling'
    and exists (
      select 1
      from public.student_profiles sp
      where sp.user_id = (select auth.uid())
    )
  );
