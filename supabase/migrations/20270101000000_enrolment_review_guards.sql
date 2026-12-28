-- Enforce the application review state machine at the database boundary.
-- Reviewers may decide only pending applications, and review attribution is immutable.

create or replace function public.guard_enrolment_review_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if old.status <> 'pending_review'
       or new.status not in ('verified', 'waitlisted', 'rejected') then
      raise exception 'Invalid enrolment review transition' using errcode = '23514';
    end if;

    if new.reviewed_by is distinct from (select auth.uid())
       or new.reviewed_at is null then
      raise exception 'Review actor and timestamp are required' using errcode = '42501';
    end if;
  elsif new.reviewed_by is distinct from old.reviewed_by
     or new.reviewed_at is distinct from old.reviewed_at then
    raise exception 'Review attribution cannot be changed without a decision' using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_enrolment_review_transition() from public, anon, authenticated;

create trigger enrolments_guard_review_transition
  before update on public.enrolments
  for each row execute function public.guard_enrolment_review_transition();
