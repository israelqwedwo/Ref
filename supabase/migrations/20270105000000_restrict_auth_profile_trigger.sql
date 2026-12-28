-- This function is invoked only by the auth.users trigger.
-- It must not be callable directly through the public API.
revoke all on function public.handle_new_user() from public, anon, authenticated;
