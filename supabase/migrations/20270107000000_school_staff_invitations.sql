-- Secure invitation records for approved school staff.
-- Invitation records are intentionally inaccessible to browser roles; only trusted
-- server-side administration using the service-role key may manage them.

create table public.school_staff_invitations (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  email text not null check (
    length(email) between 3 and 254
    and email = lower(trim(email))
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ),
  role text not null check (role in ('school_admin', 'school_staff')),
  status text not null default 'pending'
    check (status in ('pending', 'sent', 'failed')),
  invited_by uuid not null references public.profiles(id) on delete restrict,
  auth_user_id uuid references auth.users(id) on delete set null,
  failure_code text check (failure_code is null or length(failure_code) <= 80),
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create unique index school_staff_invitations_one_active_email
  on public.school_staff_invitations (school_id, email)
  where status in ('pending', 'sent');

create index school_staff_invitations_school_created_idx
  on public.school_staff_invitations (school_id, created_at desc);

alter table public.school_staff_invitations enable row level security;

revoke all on public.school_staff_invitations from anon, authenticated;

comment on table public.school_staff_invitations is
  'Private audit record for trusted server-side invitations to approved school staff. Never expose invitation records or tokens to browser clients.';
