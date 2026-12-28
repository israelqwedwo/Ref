-- Core programme data model.
-- Apply with Supabase CLI after linking a project. This migration deliberately
-- creates no public access to student or guardian data.

create extension if not exists pgcrypto;

create type public.org_member_role as enum (
  'owner',
  'super_admin',
  'programme_admin',
  'reviewer',
  'finance',
  'facilitator'
);

create type public.school_application_status as enum (
  'pending_review',
  'approved',
  'rejected',
  'suspended',
  'archived'
);

create type public.cohort_status as enum (
  'draft',
  'enrolling',
  'ready',
  'scheduled',
  'in_progress',
  'completed',
  'cancelled',
  'archived'
);

create type public.enrolment_status as enum (
  'pending_review',
  'verified',
  'waitlisted',
  'rejected',
  'withdrawn'
);

create table public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (length(full_name) <= 160),
  phone text check (phone is null or length(phone) <= 32),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organisation_memberships (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.org_member_role not null,
  created_at timestamptz not null default now(),
  unique (organisation_id, user_id)
);

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete restrict,
  name text not null check (length(trim(name)) between 2 and 180),
  region text,
  district text,
  address text,
  contact_email text,
  contact_phone text,
  application_status public.school_application_status not null default 'pending_review',
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id) on delete set null,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (contact_email is null or length(contact_email) <= 254),
  check (contact_phone is null or length(contact_phone) <= 32)
);

create table public.school_memberships (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'school_admin'
    check (role in ('school_admin', 'school_staff')),
  created_at timestamptz not null default now(),
  unique (school_id, user_id)
);

create table public.trades (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.trades (name, slug, description) values
  ('Refrigeration', 'refrigeration', 'Refrigeration systems, maintenance, diagnostics, and safe working practices.'),
  ('Cold Room', 'cold-room', 'Installation, operation, and servicing of commercial cold-room systems.'),
  ('Air Conditioning Installation and Servicing', 'air-conditioning-installation-servicing', 'Air conditioning installation, servicing, diagnostics, and maintenance.')
on conflict (slug) do nothing;

create table public.cohorts (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete restrict,
  trade_id uuid not null references public.trades(id) on delete restrict,
  title text not null check (length(trim(title)) between 2 and 160),
  target_size integer not null default 15 check (target_size between 1 and 500),
  status public.cohort_status not null default 'draft',
  enrolment_opens_at timestamptz,
  enrolment_closes_at timestamptz,
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (enrolment_closes_at is null or enrolment_opens_at is null or enrolment_closes_at > enrolment_opens_at),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create table public.student_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 2 and 160),
  date_of_birth date,
  guardian_name text check (guardian_name is null or length(guardian_name) <= 160),
  guardian_phone text check (guardian_phone is null or length(guardian_phone) <= 32),
  guardian_contact_purpose text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.enrolments (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.cohorts(id) on delete restrict,
  student_id uuid not null references public.student_profiles(id) on delete restrict,
  status public.enrolment_status not null default 'pending_review',
  application_note text,
  review_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- A student may reapply after a previous application is closed, but cannot
-- hold two live applications in the same cohort.
create unique index enrolments_one_active_per_cohort
  on public.enrolments (cohort_id, student_id)
  where status in ('pending_review', 'verified', 'waitlisted');

create index schools_org_status_idx on public.schools (organisation_id, application_status);
create index cohorts_school_status_idx on public.cohorts (school_id, status);
create index enrolments_cohort_status_idx on public.enrolments (cohort_id, status);
create index enrolments_student_created_idx on public.enrolments (student_id, created_at desc);
create index school_memberships_user_idx on public.school_memberships (user_id, school_id);
create index organisation_memberships_user_idx on public.organisation_memberships (user_id, organisation_id);

-- Fixed search_path and SECURITY DEFINER keep membership checks safe from RLS
-- recursion while exposing only boolean answers.
create or replace function public.is_org_member(target_organisation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organisation_memberships m
    where m.organisation_id = target_organisation_id
      and m.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_school_member(target_school_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.school_memberships m
    where m.school_id = target_school_id
      and m.user_id = (select auth.uid())
  );
$$;

-- Finance-only and other non-programme roles must not gain access to student PII.
create or replace function public.is_org_programme_member(target_organisation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organisation_memberships m
    where m.organisation_id = target_organisation_id
      and m.user_id = (select auth.uid())
      and m.role in ('owner', 'super_admin', 'programme_admin', 'reviewer')
  );
$$;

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
        public.is_school_member(s.id)
        or public.is_org_programme_member(s.organisation_id)
      )
  );
$$;

revoke all on function public.is_org_member(uuid) from public;
revoke all on function public.is_school_member(uuid) from public;
revoke all on function public.is_org_programme_member(uuid) from public;
revoke all on function public.can_access_student(uuid) from public;
grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.is_school_member(uuid) to authenticated;
grant execute on function public.is_org_programme_member(uuid) to authenticated;
grant execute on function public.can_access_student(uuid) to authenticated;

-- Create a minimal profile for every authenticated account.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

alter table public.organisations enable row level security;
alter table public.profiles enable row level security;
alter table public.organisation_memberships enable row level security;
alter table public.schools enable row level security;
alter table public.school_memberships enable row level security;
alter table public.trades enable row level security;
alter table public.cohorts enable row level security;
alter table public.student_profiles enable row level security;
alter table public.enrolments enable row level security;

create policy "organisation members can view their organisation"
  on public.organisations for select to authenticated
  using (public.is_org_member(id));

create policy "users can view their own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "users can update their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "members can view organisation memberships"
  on public.organisation_memberships for select to authenticated
  using (public.is_org_member(organisation_id));

create policy "organisation members can view schools"
  on public.schools for select to authenticated
  using (public.is_org_member(organisation_id));

create policy "school members can view their school"
  on public.schools for select to authenticated
  using (public.is_school_member(id));

create policy "school members can view school memberships"
  on public.school_memberships for select to authenticated
  using (public.is_school_member(school_id));

create policy "organisation members can view school memberships"
  on public.school_memberships for select to authenticated
  using (
    exists (
      select 1 from public.schools s
      where s.id = school_id and public.is_org_member(s.organisation_id)
    )
  );

create policy "authenticated users can view active trades"
  on public.trades for select to authenticated
  using (is_active);

create policy "organisation members can manage trades"
  on public.trades for all to authenticated
  using (
    exists (
      select 1 from public.organisation_memberships m
      where m.user_id = (select auth.uid())
        and m.role in ('owner', 'super_admin', 'programme_admin')
    )
  )
  with check (
    exists (
      select 1 from public.organisation_memberships m
      where m.user_id = (select auth.uid())
        and m.role in ('owner', 'super_admin', 'programme_admin')
    )
  );

create policy "school and organisation members can view cohorts"
  on public.cohorts for select to authenticated
  using (
    public.is_school_member(school_id)
    or exists (
      select 1 from public.schools s
      where s.id = school_id and public.is_org_member(s.organisation_id)
    )
  );

create policy "organisation members can manage cohorts"
  on public.cohorts for all to authenticated
  using (
    exists (
      select 1 from public.schools s
      join public.organisation_memberships m on m.organisation_id = s.organisation_id
      where s.id = school_id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'super_admin', 'programme_admin')
    )
  )
  with check (
    exists (
      select 1 from public.schools s
      join public.organisation_memberships m on m.organisation_id = s.organisation_id
      where s.id = school_id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'super_admin', 'programme_admin')
    )
  );

create policy "students and authorised staff can view student profiles"
  on public.student_profiles for select to authenticated
  using (public.can_access_student(id));

create policy "students can create their own student profile"
  on public.student_profiles for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "students can update their own student profile"
  on public.student_profiles for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "students and authorised programme staff can view enrolments"
  on public.enrolments for select to authenticated
  using (public.can_access_student(student_id));

create policy "students can apply to an open cohort"
  on public.enrolments for insert to authenticated
  with check (
    status = 'pending_review'
    and exists (
      select 1 from public.student_profiles sp
      where sp.id = student_id and sp.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.cohorts c
      where c.id = cohort_id and c.status = 'enrolling'
    )
  );

create policy "authorised organisation reviewers can update enrolments"
  on public.enrolments for update to authenticated
  using (
    exists (
      select 1
      from public.cohorts c
      join public.schools s on s.id = c.school_id
      join public.organisation_memberships m on m.organisation_id = s.organisation_id
      where c.id = cohort_id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'super_admin', 'programme_admin', 'reviewer')
    )
  )
  with check (
    reviewed_by = (select auth.uid())
    and exists (
      select 1
      from public.cohorts c
      join public.schools s on s.id = c.school_id
      join public.organisation_memberships m on m.organisation_id = s.organisation_id
      where c.id = cohort_id
        and m.user_id = (select auth.uid())
        and m.role in ('owner', 'super_admin', 'programme_admin', 'reviewer')
    )
  );

-- Explicit table/column grants complement RLS. No anonymous access and no
-- client-side provisioning of organisations or membership records.
revoke all on public.organisations, public.profiles, public.organisation_memberships,
  public.schools, public.school_memberships, public.trades, public.cohorts,
  public.student_profiles, public.enrolments from anon, authenticated;

grant select on public.organisations, public.organisation_memberships,
  public.schools, public.school_memberships, public.trades, public.cohorts,
  public.student_profiles, public.enrolments to authenticated;
grant select, update (full_name, phone) on public.profiles to authenticated;
grant insert, update (full_name, date_of_birth, guardian_name, guardian_phone,
  guardian_contact_purpose) on public.student_profiles to authenticated;
grant insert on public.enrolments to authenticated;
grant update (status, review_note, reviewed_by, reviewed_at) on public.enrolments to authenticated;
grant insert, update, delete on public.trades, public.cohorts to authenticated;

-- No client-side writes to organisations or membership tables. Provisioning
-- and role grants must be performed by trusted server-side administration.
