-- Append-only audit trail for application decisions.
-- Records status transitions and the authenticated reviewer without copying PII.

create table public.enrolment_review_events (
  id uuid primary key default gen_random_uuid(),
  enrolment_id uuid not null references public.enrolments(id) on delete restrict,
  previous_status public.enrolment_status not null,
  new_status public.enrolment_status not null,
  actor_id uuid not null references public.profiles(id) on delete restrict,
  reviewed_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (previous_status = 'pending_review'),
  check (new_status in ('verified', 'waitlisted', 'rejected'))
);

create index enrolment_review_events_enrolment_created_idx
  on public.enrolment_review_events (enrolment_id, created_at desc);

alter table public.enrolment_review_events enable row level security;

create policy "programme members can view enrolment review audit"
  on public.enrolment_review_events for select to authenticated
  using (
    exists (
      select 1
      from public.enrolments e
      join public.cohorts c on c.id = e.cohort_id
      join public.schools s on s.id = c.school_id
      where e.id = enrolment_id
        and public.is_org_programme_member(s.organisation_id)
    )
  );

revoke all on public.enrolment_review_events from anon, authenticated;
grant select on public.enrolment_review_events to authenticated;

create or replace function public.record_enrolment_review_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    insert into public.enrolment_review_events (
      enrolment_id,
      previous_status,
      new_status,
      actor_id,
      reviewed_at
    ) values (
      new.id,
      old.status,
      new.status,
      new.reviewed_by,
      new.reviewed_at
    );
  end if;
  return null;
end;
$$;

revoke all on function public.record_enrolment_review_event() from public, anon, authenticated;

create trigger enrolments_record_review_event
  after update of status on public.enrolments
  for each row execute function public.record_enrolment_review_event();

comment on table public.enrolment_review_events is
  'Append-only audit of student application decisions; stores status transitions and reviewer attribution, not student profile details.';
