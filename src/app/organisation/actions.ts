"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePortalRole } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const COHORT_MANAGER_ROLES = ["owner", "super_admin", "programme_admin"];


export async function createSchoolApplication(formData: FormData) {
  const user = await requirePortalRole("organisation");
  const name = String(formData.get("name") ?? "").trim();
  const region = String(formData.get("region") ?? "").trim();
  const district = String(formData.get("district") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  const contactName = String(formData.get("contact_name") ?? "").trim();
  const contactEmail = String(formData.get("contact_email") ?? "").trim().toLowerCase();
  const contactPhone = String(formData.get("contact_phone") ?? "").trim();
  const applicationNote = String(formData.get("application_note") ?? "").trim();

  if (name.length < 2 || name.length > 180 ||
      region.length > 100 || district.length > 100 || address.length > 500 ||
      contactName.length > 160 || contactEmail.length > 254 || contactPhone.length > 32 ||
      applicationNote.length > 2000 ||
      (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))) {
    redirect("/organisation?school=invalid");
  }

  const supabase = await createClient();
  const { data: memberships, error: membershipError } = await supabase
    .from("organisation_memberships")
    .select("organisation_id")
    .eq("user_id", user.id)
    .in("role", COHORT_MANAGER_ROLES);

  if (membershipError || !memberships?.length) {
    redirect("/organisation?school=forbidden");
  }

  const organisationId = memberships[0].organisation_id;
  const { error } = await supabase.from("schools").insert({
    organisation_id: organisationId,
    name,
    region: region || null,
    district: district || null,
    address: address || null,
    contact_name: contactName || null,
    contact_email: contactEmail || null,
    contact_phone: contactPhone || null,
    application_note: applicationNote || null,
    application_status: "pending_review",
  });

  if (error) redirect("/organisation?school=failed");

  revalidatePath("/organisation");
  redirect("/organisation?school=created");
}

export async function reviewSchoolApplication(formData: FormData) {
  const user = await requirePortalRole("organisation");
  const schoolId = String(formData.get("school_id") ?? "").trim();
  const decision = String(formData.get("decision") ?? "");
  const reviewNote = String(formData.get("review_note") ?? "").trim();

  if (!schoolId || !["approved", "rejected"].includes(decision) || reviewNote.length > 2000) {
    redirect("/organisation?school=invalid");
  }

  const supabase = await createClient();
  const { data: memberships, error: membershipError } = await supabase
    .from("organisation_memberships")
    .select("organisation_id")
    .eq("user_id", user.id)
    .in("role", ["owner", "super_admin", "programme_admin", "reviewer"]);

  if (membershipError || !memberships?.length) {
    redirect("/organisation?school=forbidden");
  }

  const organisationIds = memberships.map((membership) => membership.organisation_id);
  const { data: updated, error } = await supabase
    .from("schools")
    .update({
      application_status: decision,
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
      review_note: reviewNote || null,
    })
    .eq("id", schoolId)
    .in("organisation_id", organisationIds)
    .eq("application_status", "pending_review")
    .select("id")
    .maybeSingle();

  if (error || !updated) redirect("/organisation?school=stale");

  revalidatePath("/organisation");
  revalidatePath("/school");
  redirect("/organisation?school=updated");
}


export async function inviteSchoolStaff(formData: FormData) {
  const user = await requirePortalRole("organisation");
  const schoolId = String(formData.get("school_id") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = String(formData.get("role") ?? "school_staff");

  if (
    !schoolId ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !["school_admin", "school_staff"].includes(role)
  ) {
    redirect("/organisation?schoolAccess=invalid");
  }

  const supabase = await createClient();
  const { data: memberships, error: membershipError } = await supabase
    .from("organisation_memberships")
    .select("organisation_id")
    .eq("user_id", user.id)
    .in("role", COHORT_MANAGER_ROLES);

  if (membershipError || !memberships?.length) {
    redirect("/organisation?schoolAccess=forbidden");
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
    redirect("/organisation?schoolAccess=school");
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    redirect("/organisation?schoolAccess=configuration");
  }
  const admin = createAdminClient();

  const { data: invitation, error: invitationError } = await admin
    .from("school_staff_invitations")
    .insert({
      school_id: school.id,
      email,
      role,
      invited_by: user.id,
      status: "pending",
    })
    .select("id")
    .single();

  if (invitationError || !invitation) {
    redirect(invitationError?.code === "23505"
      ? "/organisation?schoolAccess=duplicate"
      : "/organisation?schoolAccess=failed");
  }

  const origin = process.env.NEXT_PUBLIC_SITE_URL ??
    "https://ref-israe-azidors-projects.vercel.app";
  const redirectTo = new URL("/auth/callback?next=/school", origin).toString();

  const { data: inviteData, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo,
    data: { ref_school_invitation_id: invitation.id },
  });

  if (inviteError || !inviteData.user) {
    await admin
      .from("school_staff_invitations")
      .update({ status: "failed", failure_code: "auth_invite_failed" })
      .eq("id", invitation.id);
    redirect("/organisation?schoolAccess=failed");
  }

  const { error: membershipInsertError } = await admin
    .from("school_memberships")
    .upsert({
      school_id: school.id,
      user_id: inviteData.user.id,
      role,
    }, { onConflict: "school_id,user_id" });

  if (membershipInsertError) {
    await admin
      .from("school_staff_invitations")
      .update({
        status: "failed",
        auth_user_id: inviteData.user.id,
        failure_code: "membership_provision_failed",
      })
      .eq("id", invitation.id);
    redirect("/organisation?schoolAccess=partial");
  }

  const { error: markSentError } = await admin
    .from("school_staff_invitations")
    .update({
      status: "sent",
      auth_user_id: inviteData.user.id,
      sent_at: new Date().toISOString(),
      failure_code: null,
    })
    .eq("id", invitation.id);

  if (markSentError) {
    redirect("/organisation?schoolAccess=partial");
  }

  revalidatePath("/organisation");
  revalidatePath("/school");
  redirect("/organisation?schoolAccess=sent");
}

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


export async function assignCohortFacilitator(formData: FormData) {
  const user = await requirePortalRole("organisation");
  const cohortId = String(formData.get("cohort_id") ?? "").trim();
  const facilitatorUserId = String(formData.get("facilitator_user_id") ?? "").trim();
  if (!cohortId || !facilitatorUserId) redirect("/organisation?delivery=invalid");
  const supabase = await createClient();
  const { data: memberships, error } = await supabase.from("organisation_memberships").select("organisation_id").eq("user_id", user.id).in("role", COHORT_MANAGER_ROLES);
  if (error || !memberships?.length) redirect("/organisation?delivery=forbidden");
  const organisationIds = memberships.map((item) => item.organisation_id);
  const { data: cohort } = await supabase.from("cohorts").select("id, school_id, schools(organisation_id)").eq("id", cohortId).maybeSingle();
  const schoolRelation = cohort?.schools as { organisation_id: string } | { organisation_id: string }[] | null;
  const cohortOrgId = Array.isArray(schoolRelation) ? schoolRelation[0]?.organisation_id : schoolRelation?.organisation_id;
  if (!cohort || !cohortOrgId || !organisationIds.includes(cohortOrgId)) redirect("/organisation?delivery=forbidden");
  const { data: facilitator } = await supabase.from("organisation_memberships").select("id").eq("organisation_id", cohortOrgId).eq("user_id", facilitatorUserId).eq("role", "facilitator").maybeSingle();
  if (!facilitator) redirect("/organisation?delivery=invalid");
  const { error: insertError } = await supabase.from("cohort_facilitators").insert({ cohort_id: cohortId, facilitator_user_id: facilitatorUserId, assigned_by: user.id });
  if (insertError && insertError.code !== "23505") redirect("/organisation?delivery=failed");
  revalidatePath("/organisation");
  revalidatePath("/facilitator");
  redirect("/organisation?delivery=assigned");
}

export async function createCohortSession(formData: FormData) {
  const user = await requirePortalRole("organisation");
  const cohortId = String(formData.get("cohort_id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const startsAt = new Date(String(formData.get("starts_at") ?? ""));
  const endsAt = new Date(String(formData.get("ends_at") ?? ""));
  if (!cohortId || title.length < 2 || title.length > 160 || Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt) redirect("/organisation?delivery=invalid");
  const supabase = await createClient();
  const { data: memberships } = await supabase.from("organisation_memberships").select("organisation_id").eq("user_id", user.id).in("role", COHORT_MANAGER_ROLES);
  if (!memberships?.length) redirect("/organisation?delivery=forbidden");
  const { data: cohort } = await supabase.from("cohorts").select("id, school_id, schools(organisation_id)").eq("id", cohortId).maybeSingle();
  const relation = cohort?.schools as { organisation_id: string } | { organisation_id: string }[] | null;
  const orgId = Array.isArray(relation) ? relation[0]?.organisation_id : relation?.organisation_id;
  if (!cohort || !orgId || !memberships.some((item) => item.organisation_id === orgId)) redirect("/organisation?delivery=forbidden");
  const { error } = await supabase.from("cohort_sessions").insert({ cohort_id: cohortId, title, starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString(), created_by: user.id });
  if (error) redirect("/organisation?delivery=failed");
  revalidatePath("/organisation");
  revalidatePath("/facilitator");
  revalidatePath("/school");
  redirect("/organisation?delivery=session-created");
}

export async function markAttendance(formData: FormData) {
  const user = await requirePortalRole("facilitator");
  const sessionId = String(formData.get("session_id") ?? "").trim();
  const studentId = String(formData.get("student_id") ?? "").trim();
  const status = String(formData.get("status") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  if (!sessionId || !studentId || !["present", "absent", "late", "excused"].includes(status) || note.length > 500) redirect("/facilitator?attendance=invalid");
  const supabase = await createClient();
  const { data: session } = await supabase.from("cohort_sessions").select("id, cohort_id").eq("id", sessionId).maybeSingle();
  if (!session) redirect("/facilitator?attendance=unavailable");
  const { error } = await supabase.from("attendance_records").upsert({ session_id: sessionId, student_id: studentId, status, note: note || null, marked_by: user.id, marked_at: new Date().toISOString(), updated_at: new Date().toISOString() }, { onConflict: "session_id,student_id" });
  if (error) redirect("/facilitator?attendance=failed");
  revalidatePath("/facilitator");
  revalidatePath("/student");
  redirect("/facilitator?attendance=saved");
}
