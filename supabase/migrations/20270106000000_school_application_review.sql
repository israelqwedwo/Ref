-- Support internal recording and review of school applications.
-- Public self-service intake remains disabled until anti-abuse and email verification
-- controls are implemented.

alter table public.schools
  add column contact_name text,
  add column application_note text;

alter table public.schools
  add constraint schools_contact_name_length
    check (contact_name is null or length(contact_name) <= 160),
  add constraint schools_application_note_length
    check (application_note is null or length(application_note) <= 2000);

create policy "programme managers can register pending school applications"
  on public.schools
  for insert
  to authenticated
  with check (
    application_status = 'pending_review'
    and reviewed_at is null
    and reviewed_by is null
    and review_note is null
    and exists (
      select 1
      from public.organisation_memberships m
      where m.organisation_id = schools.organisation_id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'super_admin', 'programme_admin')
    )
  );

create policy "authorised programme members can review pending school applications"
  on public.schools
  for update
  to authenticated
  using (
    application_status = 'pending_review'
    and exists (
      select 1
      from public.organisation_memberships m
      where m.organisation_id = schools.organisation_id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'super_admin', 'programme_admin', 'reviewer')
    )
  )
  with check (
    application_status in ('approved', 'rejected')
    and reviewed_by = (select auth.uid())
    and reviewed_at is not null
    and exists (
      select 1
      from public.organisation_memberships m
      where m.organisation_id = schools.organisation_id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'super_admin', 'programme_admin', 'reviewer')
    )
  );

create or replace function public.guard_school_application_review()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.application_status <> 'pending_review'
       or new.reviewed_at is not null
       or new.reviewed_by is not null
       or new.review_note is not null then
      raise exception 'School applications must begin in pending review' using errcode = '23514';
    end if;
    return new;
  end if;

  if new.application_status is distinct from old.application_status then
    if old.application_status <> 'pending_review'
       or new.application_status not in ('approved', 'rejected') then
      raise exception 'Invalid school application review transition' using errcode = '23514';
    end if;

    if new.reviewed_by is distinct from (select auth.uid())
       or new.reviewed_at is null then
      raise exception 'School review actor and timestamp are required' using errcode = '42501';
    end if;
  elsif new.reviewed_by is distinct from old.reviewed_by
     or new.reviewed_at is distinct from old.reviewed_at
     or new.review_note is distinct from old.review_note then
    raise exception 'School review attribution cannot change without a decision' using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_school_application_review() from public, anon, authenticated;

create trigger schools_guard_application_review
  before insert or update on public.schools
  for each row execute function public.guard_school_application_review();

grant insert (
  organisation_id, name, region, district, address,
  contact_name, contact_email, contact_phone,
  application_note, application_status
) on public.schools to authenticated;

grant update (
  application_status, reviewed_at, reviewed_by, review_note
) on public.schools to authenticated;

comment on column public.schools.application_note is
  'Intake summary supplied by the programme team when recording a school application; not a reviewer decision.';
