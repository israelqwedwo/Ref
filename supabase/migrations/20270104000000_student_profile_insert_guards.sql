-- Student profile creation uses generated identifiers and timestamps.
-- A student may submit only their own profile fields.
revoke insert on public.student_profiles from authenticated;
grant insert (
  user_id,
  full_name,
  date_of_birth,
  guardian_name,
  guardian_phone,
  guardian_contact_purpose
) on public.student_profiles to authenticated;
