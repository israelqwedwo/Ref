"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePortalRole } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";

const COHORT_MANAGER_ROLES = ["owner", "super_admin", "programme_admin"];

export async function createCohort(formData: FormData) {
  const user = await requirePortalRole("organisation");
  const schoolId = String(formData.get("school_id") ?? "").trim();
  const tradeId = String(formData.get("trade_id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const targetSize = Number(formData.get("target_size") ?? 15);

  if (!schoolId || !tradeId || title.length < 2 || title.length > 160 ||
      !Number.isInteger(targetSize) || targetSize < 1 || targetSize > 500) {
    redirect("/organisation?cohort=invalid");
  }

  const supabase = await createClient();
  const { data: memberships, error: membershipError } = await supabase
    .from("organisation_memberships")
    .select("organisation_id, role")
    .eq("user_id", user.id)
    .in("role", COHORT_MANAGER_ROLES);

  if (membershipError || !memberships?.length) {
    redirect("/organisation?cohort=forbidden");
  }

  const organisationIds = memberships.map((membership) => membership.organisation_id);
  const { data: school, error: schoolError } = await supabase
    .from("schools")
    .select("id")
    .eq("id", schoolId)
    .in("organisation_id", organisationIds)
    .eq("application_status", "approved")
    .maybeSingle();

  if (schoolError || !school) {
    redirect("/organisation?cohort=school");
  }

  const { data: trade, error: tradeError } = await supabase
    .from("trades")
    .select("id")
    .eq("id", tradeId)
    .eq("is_active", true)
    .maybeSingle();

  if (tradeError || !trade) {
    redirect("/organisation?cohort=trade");
  }

  const { error: insertError } = await supabase.from("cohorts").insert({
    school_id: school.id,
    trade_id: trade.id,
    title,
    target_size: targetSize,
    created_by: user.id,
  });

  if (insertError) {
    redirect("/organisation?cohort=failed");
  }

  revalidatePath("/organisation");
  revalidatePath("/school");
  redirect("/organisation?cohort=created");
}


export async function openCohortForApplications(formData: FormData) {
  const user = await requirePortalRole("organisation");
  const cohortId = String(formData.get("cohort_id") ?? "").trim();
  if (!cohortId) redirect("/organisation?cohort=invalid");

  const supabase = await createClient();
  const { data: memberships, error: membershipError } = await supabase
    .from("organisation_memberships")
    .select("organisation_id, role")
    .eq("user_id", user.id)
    .in("role", COHORT_MANAGER_ROLES);

  if (membershipError || !memberships?.length) {
    redirect("/organisation?cohort=forbidden");
  }

  const { data: cohort, error: cohortError } = await supabase
    .from("cohorts")
    .select("id, school_id, status")
    .eq("id", cohortId)
    .maybeSingle();

  if (cohortError || !cohort || cohort.status !== "draft") {
    redirect("/organisation?cohort=state");
  }

  const organisationIds = memberships.map((membership) => membership.organisation_id);
  const { data: school, error: schoolError } = await supabase
    .from("schools")
    .select("id")
    .eq("id", cohort.school_id)
    .in("organisation_id", organisationIds)
    .eq("application_status", "approved")
    .maybeSingle();

  if (schoolError || !school) redirect("/organisation?cohort=school");

  const { error: updateError } = await supabase.rpc("open_cohort_for_applications", {
    p_cohort_id: cohort.id,
  });

  if (updateError) redirect("/organisation?cohort=failed");

  revalidatePath("/organisation");
  revalidatePath("/school");
  revalidatePath("/student");
  redirect("/organisation?cohort=opened");
}


export async function reviewEnrolment(formData: FormData) {
  const user = await requirePortalRole("organisation");
  const enrolmentId = String(formData.get("enrolment_id") ?? "").trim();
  const decision = String(formData.get("decision") ?? "");

  if (!enrolmentId || !["verified", "waitlisted", "rejected"].includes(decision)) {
    redirect("/organisation?review=invalid");
  }

  const supabase = await createClient();
  const { data: reviewerMemberships, error: membershipError } = await supabase
    .from("organisation_memberships")
    .select("organisation_id")
    .eq("user_id", user.id)
    .in("role", ["owner", "super_admin", "programme_admin", "reviewer"]);

  if (membershipError || !reviewerMemberships?.length) {
    redirect("/organisation?review=forbidden");
  }

  const organisationIds = reviewerMemberships.map((membership) => membership.organisation_id);
  const { data: schools, error: schoolError } = await supabase
    .from("schools")
    .select("id")
    .in("organisation_id", organisationIds);
  const schoolIds = (schools ?? []).map((school) => school.id);

  if (schoolError || !schoolIds.length) {
    redirect("/organisation?review=forbidden");
  }

  const { data: organisationCohorts, error: cohortError } = await supabase
    .from("cohorts")
    .select("id")
    .in("school_id", schoolIds);

  const organisationCohortIds = (organisationCohorts ?? []).map((cohort) => cohort.id);
  if (cohortError || !organisationCohortIds.length) {
    redirect("/organisation?review=forbidden");
  }

  const { data: updated, error: updateError } = await supabase
    .from("enrolments")
    .update({
      status: decision,
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", enrolmentId)
    .in("cohort_id", organisationCohortIds)
    .eq("status", "pending_review")
    .select("id")
    .maybeSingle();

  if (updateError || !updated) redirect("/organisation?review=stale");

  revalidatePath("/organisation");
  revalidatePath("/student");
  revalidatePath("/school");
  redirect("/organisation?review=updated");
}


export async function scheduleCohort(formData: FormData) {
  const user = await requirePortalRole("organisation");
  const cohortId = String(formData.get("cohort_id") ?? "").trim();
  const startsAtInput = String(formData.get("starts_at") ?? "").trim();
  const endsAtInput = String(formData.get("ends_at") ?? "").trim();
  const startsAt = new Date(startsAtInput);
  const endsAt = new Date(endsAtInput);

  if (!cohortId || !startsAtInput || !endsAtInput ||
      Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) ||
      endsAt <= startsAt || startsAt <= new Date()) {
    redirect("/organisation?cohort=schedule-invalid");
  }

  const supabase = await createClient();
  const { data: memberships, error: membershipError } = await supabase
    .from("organisation_memberships")
    .select("organisation_id")
    .eq("user_id", user.id)
    .in("role", COHORT_MANAGER_ROLES);

  if (membershipError || !memberships?.length) {
    redirect("/organisation?cohort=forbidden");
  }

  const { data: cohort, error: cohortError } = await supabase
    .from("cohorts")
    .select("id, school_id, status")
    .eq("id", cohortId)
    .maybeSingle();

  if (cohortError || !cohort || cohort.status !== "ready") {
    redirect("/organisation?cohort=not-ready");
  }

  const organisationIds = memberships.map((membership) => membership.organisation_id);
  const { data: school, error: schoolError } = await supabase
    .from("schools")
    .select("id")
    .eq("id", cohort.school_id)
    .in("organisation_id", organisationIds)
    .eq("application_status", "approved")
    .maybeSingle();

  if (schoolError || !school) redirect("/organisation?cohort=school");

  const { error: updateError } = await supabase.rpc("schedule_cohort", {
    p_cohort_id: cohort.id,
    p_starts_at: startsAt.toISOString(),
    p_ends_at: endsAt.toISOString(),
  });

  if (updateError) redirect("/organisation?cohort=failed");

  revalidatePath("/organisation");
  revalidatePath("/school");
  revalidatePath("/student");
  redirect("/organisation?cohort=scheduled");
}
