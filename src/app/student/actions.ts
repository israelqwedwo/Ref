"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requirePortalRole } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";

export async function applyToCohort(formData: FormData) {
  const user = await requirePortalRole("student");
  const cohortId = String(formData.get("cohort_id") ?? "").trim();

  if (!cohortId) redirect("/student?application=invalid");

  const supabase = await createClient();
  const { data: student, error: studentError } = await supabase
    .from("student_profiles")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (studentError || !student) redirect("/student?application=profile");

  const { error } = await supabase.from("enrolments").insert({
    cohort_id: cohortId,
    student_id: student.id,
    status: "pending_review",
  });

  if (error?.code === "23505") redirect("/student?application=duplicate");
  if (error) redirect("/student?application=unavailable");

  revalidatePath("/student");
  redirect("/student?application=submitted");
}
