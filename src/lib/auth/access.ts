import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type PortalRole = "organisation" | "school" | "student" | "facilitator";

export async function getUserDestination() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return "/login";

  const [organisationResult, schoolResult, studentResult, facilitatorResult] = await Promise.all([
    supabase.from("organisation_memberships").select("role").eq("user_id", user.id).limit(1),
    supabase.from("school_memberships").select("id").eq("user_id", user.id).limit(1),
    supabase.from("student_profiles").select("id").eq("user_id", user.id).maybeSingle(),
    supabase.from("organisation_memberships").select("id").eq("user_id", user.id).eq("role", "facilitator").limit(1),
  ]);

  if (organisationResult.error || schoolResult.error || studentResult.error || facilitatorResult.error) return "/access-pending";
  if (facilitatorResult.data?.length) return "/facilitator";
  if (organisationResult.data?.some((membership) => membership.role !== "facilitator")) return "/organisation";
  if (schoolResult.data?.length) return "/school";
  if (studentResult.data) return "/student";
  return "/access-pending";
}

export async function requirePortalRole(role: PortalRole) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  let allowed = false;
  if (role === "organisation") {
    const { data, error } = await supabase.from("organisation_memberships").select("id").eq("user_id", user.id).in("role", ["owner", "super_admin", "programme_admin", "reviewer", "finance"]).limit(1);
    allowed = !error && Boolean(data?.length);
  } else if (role === "facilitator") {
    const { data, error } = await supabase.from("organisation_memberships").select("id").eq("user_id", user.id).eq("role", "facilitator").limit(1);
    allowed = !error && Boolean(data?.length);
  } else if (role === "school") {
    const { data, error } = await supabase.from("school_memberships").select("id").eq("user_id", user.id).limit(1);
    allowed = !error && Boolean(data?.length);
  } else {
    const { data, error } = await supabase.from("student_profiles").select("id").eq("user_id", user.id).maybeSingle();
    allowed = !error && Boolean(data);
  }

  if (!allowed) redirect(await getUserDestination());
  return user;
}
