-- Students may submit an application, but cannot supply review decisions,
-- reviewer attribution, or system timestamps in an INSERT payload.
revoke insert on public.enrolments from authenticated;
grant insert (cohort_id, student_id, application_note)
  on public.enrolments to authenticated;
