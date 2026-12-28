import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type PortalRole = "organisation" | "school" | "student";

export async function getUserDestination() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return "/login";

  const [organisationResult, schoolResult, studentResult] = await Promise.all([
    supabase
      .from("organisation_memberships")
      .select("role")
      .eq("user_id", user.id)
      .limit(1),
    supabase
      .from("school_memberships")
      .select("id")
      .eq("user_id", user.id)
      .limit(1),
    supabase
      .from("student_profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  if (organisationResult.error || schoolResult.error || studentResult.error) {
    return "/access-pending";
  }

  if (organisationResult.data?.length) return "/organisation";
  if (schoolResult.data?.length) return "/school";
  if (studentResult.data) return "/student";
  return "/access-pending";
}

export async function requirePortalRole(role: PortalRole) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  let allowed = false;

  if (role === "organisation") {
    const { data, error } = await supabase
      .from("organisation_memberships")
      .select("id")
      .eq("user_id", user.id)
      .limit(1);
    allowed = !error && Boolean(data?.length);
  } else if (role === "school") {
    const { data, error } = await supabase
      .from("school_memberships")
      .select("id")
      .eq("user_id", user.id)
      .limit(1);
    allowed = !error && Boolean(data?.length);
  } else {
    const { data, error } = await supabase
      .from("student_profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();
    allowed = !error && Boolean(data);
  }

  if (!allowed) redirect(await getUserDestination());
  return user;
}
