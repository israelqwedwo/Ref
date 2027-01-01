import { requirePortalRole } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { PortalShell } from "@/components/portal-shell";
import { assignCohortFacilitator, createCohortSession, createCohort, createSchoolApplication, inviteSchoolStaff, openCohortForApplications, reviewEnrolment, reviewSchoolApplication, scheduleCohort } from "./actions";

type SchoolRow = {
  id: string;
  name: string;
  region: string | null;
  district: string | null;
  application_status: string;
};

type PendingSchoolApplicationRow = {
  id: string;
  name: string;
  region: string | null;
  district: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  application_note: string | null;
  created_at: string;
};
type PendingEnrolmentRow = { id: string; cohort_id: string; student_id: string; created_at: string };
type StudentNameRow = { id: string; full_name: string };
type CohortLabelRow = { id: string; title: string };
type FacilitatorOption = { user_id: string; profiles: { full_name: string | null } | { full_name: string | null }[] | null };

type CohortRow = {
  id: string;
  school_id: string;
  title: string;
  status: string;
  target_size: number;
  starts_at: string | null;
  shortfall_flag: boolean;
  trades: { name: string } | { name: string }[] | null;
};

function relationName(value: CohortRow["trades"]) {
  if (Array.isArray(value)) return value[0]?.name ?? "Trade not set";
  return value?.name ?? "Trade not set";
}

function label(value: string) {
  return value.replaceAll("_", " ");
}

type OrganisationPageProps = { searchParams: Promise<{ cohort?: string; review?: string; school?: string; schoolAccess?: string; delivery?: string }> };

export default async function OrganisationPage({ searchParams }: OrganisationPageProps) {
  const { cohort: cohortNotice, review: reviewNotice, school: schoolNotice, schoolAccess: schoolAccessNotice, delivery: deliveryNotice } = await searchParams;
  const user = await requirePortalRole("organisation");
  const supabase = await createClient();

  const { data: memberships, error: membershipError } = await supabase
    .from("organisation_memberships")
    .select("organisation_id, role")
    .eq("user_id", user.id);

  const organisationIds = (memberships ?? []).map((item) => item.organisation_id);
  const canCreateCohorts = (memberships ?? []).some((membership) =>
    ["owner", "super_admin", "programme_admin"].includes(membership.role),
  );
  const canReviewApplications = (memberships ?? []).some((membership) =>
    ["owner", "super_admin", "programme_admin", "reviewer"].includes(membership.role),
  );
  const { data: schoolData, error: schoolError } = organisationIds.length
    ? await supabase
        .from("schools")
        .select("id, name, region, district, application_status")
        .in("organisation_id", organisationIds)
        .order("name")
    : { data: [], error: null };

  const schools = (schoolData ?? []) as SchoolRow[];
  const { data: pendingSchoolData, error: pendingSchoolError } = canReviewApplications && organisationIds.length
    ? await supabase
        .from("schools")
        .select("id, name, region, district, contact_name, contact_email, contact_phone, application_note, created_at")
        .in("organisation_id", organisationIds)
        .eq("application_status", "pending_review")
        .order("created_at", { ascending: true })
    : { data: [], error: null };
  const pendingSchoolApplications = (pendingSchoolData ?? []) as PendingSchoolApplicationRow[];
  const { data: tradeData } = await supabase
    .from("trades")
    .select("id, name")
    .eq("is_active", true)
    .order("name");
  const trades = tradeData ?? [];
  const schoolIds = schools.map((school) => school.id);
  const { data: cohortData, error: cohortError } = schoolIds.length
    ? await supabase
        .from("cohorts")
        .select("id, school_id, title, status, target_size, starts_at, shortfall_flag, trades(name)")
        .in("school_id", schoolIds)
        .order("created_at", { ascending: false })
    : { data: [], error: null };

  const cohorts = (cohortData ?? []) as CohortRow[];
  const { data: facilitatorData } = canCreateCohorts && organisationIds.length
    ? await supabase.from("organisation_memberships").select("user_id, profiles(full_name)").in("organisation_id", organisationIds).eq("role", "facilitator")
    : { data: [] };
  const facilitatorOptions = (facilitatorData ?? []) as unknown as FacilitatorOption[];
  const uniqueFacilitators = [...new Map(facilitatorOptions.map((item) => [item.user_id, item])).values()];
  const { data: organisation } = organisationIds.length
    ? await supabase
        .from("organisations")
        .select("name")
        .eq("id", organisationIds[0])
        .maybeSingle()
    : { data: null };
  const hasError = Boolean(membershipError || schoolError || pendingSchoolError || cohortError);
  const organisationName = organisation?.name ?? "Programme overview";
  const cohortIds = cohorts.map((cohort) => cohort.id);
  const { data: pendingData, error: pendingError } = canReviewApplications && cohortIds.length
    ? await supabase
        .from("enrolments")
        .select("id, cohort_id, student_id, created_at")
        .in("cohort_id", cohortIds)
        .eq("status", "pending_review")
        .order("created_at", { ascending: true })
    : { data: [], error: null };
  const pendingApplications = (pendingData ?? []) as PendingEnrolmentRow[];
  const pendingStudentIds = [...new Set(pendingApplications.map((item) => item.student_id))];
  const pendingCohortIds = [...new Set(pendingApplications.map((item) => item.cohort_id))];
  const [{ data: studentNames }, { data: cohortLabels }] = await Promise.all([
    pendingStudentIds.length
      ? supabase.from("student_profiles").select("id, full_name").in("id", pendingStudentIds)
      : Promise.resolve({ data: [] }),
    pendingCohortIds.length
      ? supabase.from("cohorts").select("id, title").in("id", pendingCohortIds)
      : Promise.resolve({ data: [] }),
  ]);
  const studentNameRows = (studentNames ?? []) as StudentNameRow[];
  const cohortLabelRows = (cohortLabels ?? []) as CohortLabelRow[];
  const noticeMessages: Record<string, string> = {
    created: "Your cohort has been created as a draft.",
    opened: "Applications are now open for that cohort.",
    state: "Only draft cohorts can be opened for applications.",
    scheduled: "The cohort has been scheduled.",
    "schedule-invalid": "Enter a future start time and an end time after the start.",
    "not-ready": "A cohort must reach its verified-student target before it can be scheduled.",
    invalid: "Check the cohort name and target. The target must be between 1 and 500.",
    forbidden: "Your account does not have permission to create cohorts.",
    school: "Choose an approved school connected to your organisation.",
    trade: "Choose an active trade from the catalogue.",
    failed: "The cohort could not be created. Please try again or contact support.",
  };
  const schoolMessages: Record<string, string> = {
    created: "The school application has been recorded and is awaiting review.",
    invalid: "Check the school name and contact details, then try again.",
    forbidden: "Your account is not authorised to register or review school applications.",
    updated: "The school application decision has been saved.",
    stale: "That school application has already been reviewed or is no longer available.",
    failed: "The school application could not be saved. Please try again.",
  };
  const schoolAccessMessages: Record<string, string> = {
    sent: "The invitation email was sent and the school membership was provisioned. The staff member must accept the invitation before signing in.",
    invalid: "Enter a valid email address, select a school and choose a valid access role.",
    forbidden: "Only authorised programme managers can invite school staff.",
    school: "Choose an approved school belonging to your organisation.",
    configuration: "Staff invitations are not configured yet. The platform administrator must add the server-only Supabase service-role key to the hosting environment.",
    duplicate: "An active invitation already exists for this email address at that school.",
    failed: "The invitation could not be sent. The address may already belong to a REF account, or email delivery may not be configured.",
    partial: "The invitation was sent, but school access could not be fully provisioned. Do not send another invitation; an administrator needs to repair this invitation record.",
  };
  const reviewMessages: Record<string, string> = {
    updated: "The application decision has been saved.",
    invalid: "The application decision was not valid.",
    forbidden: "Your account is not authorised to review student applications.",
    stale: "That application has already been reviewed or is no longer available.",
  };

  return (
    <PortalShell
      area="Organisation"
      email={user.email ?? ""}
      eyebrow="Programme administration"
      title={organisationName || "Your programme, in one place."}
      description="A live overview of the schools and training cohorts connected to your organisation. Student identities and guardian details are not displayed in this overview."
    >
      {cohortNotice && noticeMessages[cohortNotice] ? (
        <p role="status" className="mb-6 rounded-xl border border-ink/10 bg-white px-4 py-3 text-sm text-ink/70">
          {noticeMessages[cohortNotice]}
        </p>
      ) : null}
      {schoolNotice && schoolMessages[schoolNotice] ? (
        <p role="status" className="mb-6 rounded-xl border border-ink/10 bg-white px-4 py-3 text-sm text-ink/70">
          {schoolMessages[schoolNotice]}
        </p>
      ) : null}
      {schoolAccessNotice && schoolAccessMessages[schoolAccessNotice] ? (
        <p role="status" className="mb-6 rounded-xl border border-ink/10 bg-white px-4 py-3 text-sm text-ink/70">
          {schoolAccessMessages[schoolAccessNotice]}
        </p>
      ) : null}
      {deliveryNotice ? <p role="status" className="mb-6 rounded-xl border border-ink/10 bg-white px-4 py-3 text-sm text-ink/70">{({ assigned: "Facilitator assigned to the cohort.", "session-created": "Training session scheduled.", invalid: "Check the facilitator or session details.", forbidden: "You are not authorised to manage this cohort.", failed: "The delivery update could not be saved. Please try again." } as Record<string, string>)[deliveryNotice] ?? ""}</p> : null}
      {reviewNotice && reviewMessages[reviewNotice] ? (
        <p role="status" className="mb-6 rounded-xl border border-ink/10 bg-white px-4 py-3 text-sm text-ink/70">
          {reviewMessages[reviewNotice]}
        </p>
      ) : null}
      {hasError ? (
        <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
          Some workspace information could not be loaded. Refresh the page or contact your platform administrator if the issue continues.
        </div>
      ) : (
        <>
          <section id="overview" className="scroll-mt-28 overflow-hidden rounded-[28px] bg-[#103d34] text-white shadow-soft">
            <div className="grid gap-7 p-6 sm:p-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#a8d9c7]">Your programme at a glance</p>
                <h2 className="mt-3 max-w-xl text-2xl font-semibold tracking-tight sm:text-3xl">Build skills. Coordinate delivery. Track progress.</h2>
                <p className="mt-3 max-w-xl text-sm leading-6 text-white/65">Manage your school network, review applications and keep every training cohort moving from setup into practical delivery.</p>
              </div>
              <div className="flex flex-wrap gap-2 lg:justify-end">
                <a href="#setup" className="rounded-full bg-white px-4 py-2.5 text-xs font-bold text-[#103d34] transition hover:bg-[#e6f4ed]">Create a cohort</a>
                <a href="#applications" className="rounded-full border border-white/25 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10">Review students</a>
                <a href="#delivery" className="rounded-full border border-white/25 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/10">Manage delivery</a>
              </div>
            </div>
            <div className="grid grid-cols-2 border-t border-white/10 sm:grid-cols-4">
              <div className="border-r border-white/10 p-5"><p className="text-[10px] font-semibold uppercase tracking-wider text-white/55">Schools</p><p className="mt-2 text-3xl font-semibold tabular-nums">{schools.length}</p><p className="mt-1 text-[11px] text-white/50">In your network</p></div>
              <div className="p-5 sm:border-r sm:border-white/10"><p className="text-[10px] font-semibold uppercase tracking-wider text-white/55">Cohorts</p><p className="mt-2 text-3xl font-semibold tabular-nums">{cohorts.length}</p><p className="mt-1 text-[11px] text-white/50">Across all schools</p></div>
              <div className="border-r border-t border-white/10 p-5 sm:border-t-0"><p className="text-[10px] font-semibold uppercase tracking-wider text-white/55">Student reviews</p><p className="mt-2 text-3xl font-semibold tabular-nums">{pendingApplications.length}</p><p className="mt-1 text-[11px] text-white/50">Awaiting a decision</p></div>
              <div className="border-t border-white/10 p-5 sm:border-t-0"><p className="text-[10px] font-semibold uppercase tracking-wider text-white/55">In delivery</p><p className="mt-2 text-3xl font-semibold tabular-nums">{cohorts.filter((cohort) => ["scheduled", "in_progress"].includes(cohort.status)).length}</p><p className="mt-1 text-[11px] text-white/50">Scheduled or active</p></div>
            </div>
          </section>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <Metric label="Pending school applications" value={pendingSchoolApplications.length} detail="School intake awaiting review" />
            <Metric label="Cohorts ready to schedule" value={cohorts.filter((cohort) => cohort.status === "ready").length} detail="Verified student target reached" />
            <Metric label="Facilitators available" value={uniqueFacilitators.length} detail="Registered in your organisation" />
          </div>
          <section id="schools" className="mt-9 scroll-mt-28">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div><p className="eyebrow">Programme network</p><h2 className="mt-2 text-xl font-semibold">Participating schools</h2></div>
              <p className="text-xs text-ink/45">Showing {schools.length} {schools.length === 1 ? "school" : "schools"}</p>
            </div>
            {schools.length ? (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {schools.map((school) => {
                  const schoolCohorts = cohorts.filter((cohort) => cohort.school_id === school.id);
                  return (
                    <article key={school.id} className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft">
                      <div className="flex items-start justify-between gap-3">
                        <div><h3 className="font-semibold">{school.name}</h3><p className="mt-1 text-xs text-ink/50">{[school.district, school.region].filter(Boolean).join(", ") || "Location not added"}</p></div>
                        <span className="rounded-full bg-mint px-3 py-1 text-[10px] font-bold capitalize text-forest">{label(school.application_status)}</span>
                      </div>
                      <div className="mt-5 flex items-center justify-between border-t border-ink/10 pt-4 text-xs">
                        <span className="text-ink/55">{schoolCohorts.length} {schoolCohorts.length === 1 ? "cohort" : "cohorts"}</span>
                        <span className="font-semibold text-forest">{schoolCohorts.filter((cohort) => ["ready", "scheduled", "in_progress"].includes(cohort.status)).length} progressing</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : <EmptyState title="No schools have been added yet" text="School records will appear here after an application is recorded and approved." />}
          </section>
          <section id="school-applications" className="mt-10 scroll-mt-28 grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
            {canCreateCohorts ? <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft sm:p-7">
              <p className="eyebrow">School intake</p>
              <h2 className="mt-2 text-xl font-semibold">Record a school application</h2>
              <p className="mt-2 text-sm leading-6 text-ink/55">
                Enter details from a school application received by your programme team. New records remain pending until an authorised reviewer makes a decision.
              </p>
              <form action={createSchoolApplication} className="mt-5 grid gap-3">
                <label className="block">
                  <span className="text-xs font-semibold text-ink/65">School name</span>
                  <input required minLength={2} maxLength={180} name="name" placeholder="School's registered name" className="mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3 py-3 text-sm" />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-semibold text-ink/65">Region</span>
                    <input maxLength={100} name="region" placeholder="e.g. Greater Accra" className="mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3 py-3 text-sm" />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-ink/65">District</span>
                    <input maxLength={100} name="district" placeholder="District" className="mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3 py-3 text-sm" />
                  </label>
                </div>
                <label className="block">
                  <span className="text-xs font-semibold text-ink/65">School address</span>
                  <input maxLength={500} name="address" placeholder="Street, town or digital address" className="mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3 py-3 text-sm" />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-ink/65">Contact person</span>
                  <input maxLength={160} name="contact_name" placeholder="Applicant or school representative" className="mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3 py-3 text-sm" />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-semibold text-ink/65">Contact email</span>
                    <input type="email" maxLength={254} name="contact_email" placeholder="name@school.edu" className="mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3 py-3 text-sm" />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-ink/65">Contact phone</span>
                    <input type="tel" maxLength={32} name="contact_phone" placeholder="School contact number" className="mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3 py-3 text-sm" />
                  </label>
                </div>
                <label className="block">
                  <span className="text-xs font-semibold text-ink/65">Application summary</span>
                  <textarea maxLength={2000} rows={3} name="application_note" placeholder="Briefly record the school's request or relevant context." className="mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3 py-3 text-sm" />
                </label>
                <button type="submit" className="mt-1 rounded-full bg-forest px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#104b3c]">Save pending application</button>
              </form>
              <p className="mt-3 text-[11px] leading-5 text-ink/45">This is an internal intake tool. Public self-service school applications are not open yet.</p>
            </div> : null}
            {canReviewApplications ? <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft sm:p-7">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div><p className="eyebrow">Review queue</p><h2 className="mt-2 text-xl font-semibold">Pending school applications</h2></div>
                <span className="text-xs text-ink/50">{pendingSchoolApplications.length} awaiting review</span>
              </div>
              {pendingSchoolApplications.length ? (
                <div className="mt-4 divide-y divide-ink/10">
                  {pendingSchoolApplications.map((school) => (
                    <article key={school.id} className="py-5 first:pt-1">
                      <h3 className="font-semibold">{school.name}</h3>
                      <p className="mt-1 text-xs text-ink/50">{[school.district, school.region].filter(Boolean).join(", ") || "Location not supplied"}</p>
                      {school.contact_name || school.contact_email || school.contact_phone ? (
                        <p className="mt-2 text-xs leading-5 text-ink/60">{[school.contact_name, school.contact_email, school.contact_phone].filter(Boolean).join(" · ")}</p>
                      ) : null}
                      {school.application_note ? <p className="mt-3 rounded-xl bg-paper p-3 text-xs leading-5 text-ink/60">{school.application_note}</p> : null}
                      <form action={reviewSchoolApplication} className="mt-4 grid gap-2">
                        <input type="hidden" name="school_id" value={school.id} />
                        <label className="block">
                          <span className="text-xs font-semibold text-ink/65">Reviewer note (optional)</span>
                          <textarea name="review_note" maxLength={2000} rows={2} className="mt-1 w-full rounded-xl border border-ink/15 bg-white px-3 py-2 text-sm" placeholder="Record the reason for your decision." />
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <button type="submit" name="decision" value="approved" className="rounded-full bg-forest px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#104b3c]">Approve school</button>
                          <button type="submit" name="decision" value="rejected" className="rounded-full border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-50">Reject application</button>
                        </div>
                      </form>
                    </article>
                  ))}
                </div>
              ) : <EmptyState title="No applications awaiting review" text="New school applications recorded by your programme team will appear here." />}
              <p className="mt-4 border-t border-ink/10 pt-4 text-[11px] leading-5 text-ink/45">Approval creates an approved school record for cohort setup. School staff accounts and access must be provisioned separately.</p>
            </div> : null}
          </section>
          {canCreateCohorts ? (
            <section id="school-access" className="mt-10 scroll-mt-28 rounded-2xl border border-ink/10 bg-white p-5 shadow-soft sm:p-7">
              <p className="eyebrow">School access</p>
              <h2 className="mt-2 text-xl font-semibold">Invite school staff</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/55">
                Invite an authorised representative to the workspace of an approved school. Their account will be linked to that school only.
              </p>
              {schools.some((school) => school.application_status === "approved") ? (
                <form action={inviteSchoolStaff} className="mt-5 grid gap-4 md:grid-cols-3">
                  <label className="block">
                    <span className="text-xs font-semibold text-ink/65">Approved school</span>
                    <select required name="school_id" className="mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3 py-3 text-sm">
                      <option value="">Select a school</option>
                      {schools.filter((school) => school.application_status === "approved").map((school) => (
                        <option key={school.id} value={school.id}>{school.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-ink/65">Staff email</span>
                    <input required type="email" maxLength={254} name="email" autoComplete="email" placeholder="staff@school.edu" className="mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3 py-3 text-sm" />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-ink/65">Access level</span>
                    <select name="role" defaultValue="school_staff" className="mt-1.5 w-full rounded-xl border border-ink/15 bg-white px-3 py-3 text-sm">
                      <option value="school_staff">School staff — cohort overview</option>
                      <option value="school_admin">School administrator — includes student records</option>
                    </select>
                  </label>
                  <div className="md:col-span-3">
                    <button type="submit" className="rounded-full bg-forest px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#104b3c]">Send school invitation</button>
                  </div>
                </form>
              ) : (
                <p className="mt-4 rounded-xl bg-paper p-4 text-sm text-ink/55">Approve a school application before inviting its staff.</p>
              )}
              <p className="mt-4 rounded-xl bg-paper p-4 text-xs leading-5 text-ink/55">
                School staff can view operational cohort information. School administrators can also access student records, so grant that role only to trusted people with a genuine safeguarding need. Invitations require the server-only Supabase service-role key and a working Supabase email sender.
              </p>
            </section>
          ) : null}
          {canCreateCohorts ? (
            <section id="setup" className="mt-10 scroll-mt-28 rounded-2xl border border-ink/10 bg-white p-5 shadow-soft sm:p-7">
              <p className="eyebrow">Programme setup</p>
              <h2 className="mt-2 text-xl font-semibold">Create a training cohort</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/55">
                Create a draft cohort for an approved school. It will not accept applications until its status is deliberately changed to enrolling.
              </p>
              {schools.some((school) => school.application_status === "approved") && trades.length ? (
                <form action={createCohort} className="mt-6 grid gap-4 md:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-semibold text-ink/65">Approved school</span>
                    <select required name="school_id" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-3 text-sm">
                      <option value="">Select a school</option>
                      {schools.filter((school) => school.application_status === "approved").map((school) => (
                        <option key={school.id} value={school.id}>{school.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-ink/65">Trade</span>
                    <select required name="trade_id" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-3 text-sm">
                      <option value="">Select a trade</option>
                      {trades.map((trade) => <option key={trade.id} value={trade.id}>{trade.name}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-ink/65">Cohort name</span>
                    <input required minLength={2} maxLength={160} name="title" placeholder="e.g. Refrigeration Cohort 1" className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-3 text-sm" />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-ink/65">Verified student target</span>
                    <input required type="number" name="target_size" min={1} max={500} defaultValue={15} className="mt-2 w-full rounded-xl border border-ink/15 bg-white px-3 py-3 text-sm" />
                  </label>
                  <div className="md:col-span-2">
                    <button type="submit" className="rounded-full bg-forest px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#104b3c]">
                      Create draft cohort
                    </button>
                  </div>
                </form>
              ) : (
                <p className="mt-5 rounded-xl bg-paper p-4 text-sm text-ink/55">
                  An approved school and an active trade are required before you can create a cohort.
                </p>
              )}
            </section>
          ) : null}
          {canReviewApplications ? (
            <section id="applications" className="mt-10 scroll-mt-28 rounded-2xl border border-ink/10 bg-white p-5 shadow-soft sm:p-7">
              <p className="eyebrow">Student applications</p>
              <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
                <h2 className="text-xl font-semibold">Pending review</h2>
                <span className="text-xs text-ink/50">{pendingApplications.length} awaiting a decision</span>
              </div>
              {pendingError ? (
                <p role="alert" className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Pending applications could not be loaded. Check your access or contact the platform administrator.</p>
              ) : pendingApplications.length ? (
                <div className="mt-4 divide-y divide-ink/10">
                  {pendingApplications.map((application) => (
                    <article key={application.id} className="flex flex-wrap items-center justify-between gap-4 py-5 first:pt-2">
                      <div>
                        <h3 className="font-semibold">{studentNameRows.find((student) => student.id === application.student_id)?.full_name ?? "Student record"}</h3>
                        <p className="mt-1 text-xs text-ink/50">{cohortLabelRows.find((cohort) => cohort.id === application.cohort_id)?.title ?? "Training cohort"} · Applied {new Date(application.created_at).toLocaleDateString("en-GH", { dateStyle: "medium" })}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <form action={reviewEnrolment}><input type="hidden" name="enrolment_id" value={application.id} /><button name="decision" value="verified" type="submit" className="rounded-full bg-forest px-4 py-2 text-xs font-semibold text-white hover:bg-[#104b3c]">Verify</button></form>
                        <form action={reviewEnrolment}><input type="hidden" name="enrolment_id" value={application.id} /><button name="decision" value="waitlisted" type="submit" className="rounded-full border border-ink/15 px-4 py-2 text-xs font-semibold hover:border-forest">Waitlist</button></form>
                        <form action={reviewEnrolment}><input type="hidden" name="enrolment_id" value={application.id} /><button name="decision" value="rejected" type="submit" className="rounded-full border border-red-200 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50">Reject</button></form>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="mt-4 rounded-xl border border-dashed border-ink/15 p-6 text-sm text-ink/55">There are no applications waiting for review.</p>
              )}
            </section>
          ) : null}
          <section id="delivery" className="mt-10 scroll-mt-28">
            <p className="eyebrow">Training delivery</p><h2 className="mt-2 text-xl font-semibold">Cohort overview</h2>
            {cohorts.length ? (
              <div className="mt-4 overflow-hidden rounded-2xl border border-ink/10 bg-white">
                {cohorts.map((cohort, index) => (
                  <div key={cohort.id} className={`flex flex-wrap items-start justify-between gap-3 p-5 ${index ? "border-t border-ink/10" : ""}`}>
                    <div><p className="font-semibold">{cohort.title}</p><p className="mt-1 text-xs text-ink/50">{relationName(cohort.trades)} · {schools.find((school) => school.id === cohort.school_id)?.name ?? "School"}</p></div>
                    <div className="text-right"><span className="rounded-full bg-paper px-3 py-1 text-[10px] font-bold capitalize">{label(cohort.status)}</span><p className="mt-2 text-xs text-ink/50">Target: {cohort.target_size}</p>
                      {cohort.shortfall_flag ? <p className="mt-2 text-[10px] font-semibold text-amber-700">Below target — review enrolment shortfall</p> : null}
                      {canCreateCohorts ? <div className="mt-4 grid min-w-[230px] gap-3 text-left border-t border-ink/10 pt-3">
                        <form action={assignCohortFacilitator} className="grid gap-2">
                          <input type="hidden" name="cohort_id" value={cohort.id} />
                          <label className="text-[10px] font-semibold text-ink/55">Assign facilitator
                            <select required name="facilitator_user_id" className="mt-1 w-full rounded-lg border border-ink/15 bg-white px-2 py-2 text-xs">
                              <option value="">Select facilitator</option>
                              {uniqueFacilitators.map((item) => { const profile = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles; return <option key={item.user_id} value={item.user_id}>{profile?.full_name || "Facilitator"} · {item.user_id.slice(0, 8)}</option>; })}
                            </select>
                          </label>
                          <button disabled={!uniqueFacilitators.length} type="submit" className="rounded-full border border-forest/25 px-3 py-2 text-[10px] font-semibold text-forest disabled:opacity-40">Assign to cohort</button>
                        </form>
                        <form action={createCohortSession} className="grid gap-2 border-t border-ink/10 pt-3">
                          <input type="hidden" name="cohort_id" value={cohort.id} />
                          <label className="text-[10px] font-semibold text-ink/55">Session title<input required minLength={2} maxLength={160} name="title" placeholder="e.g. Practical workshop 1" className="mt-1 w-full rounded-lg border border-ink/15 px-2 py-2 text-xs" /></label>
                          <label className="text-[10px] font-semibold text-ink/55">Starts<input required type="datetime-local" name="starts_at" className="mt-1 w-full rounded-lg border border-ink/15 px-2 py-2 text-xs" /></label>
                          <label className="text-[10px] font-semibold text-ink/55">Ends<input required type="datetime-local" name="ends_at" className="mt-1 w-full rounded-lg border border-ink/15 px-2 py-2 text-xs" /></label>
                          <button type="submit" className="rounded-full bg-forest px-3 py-2 text-[10px] font-semibold text-white">Add session</button>
                        </form>
                      </div> : null}
                      {canCreateCohorts && cohort.status === "draft" ? (
                        <form action={openCohortForApplications} className="mt-3">
                          <input type="hidden" name="cohort_id" value={cohort.id} />
                          <button type="submit" className="rounded-full border border-forest/25 px-3 py-2 text-[10px] font-semibold text-forest hover:bg-mint">Open applications</button>
                        </form>
                      ) : null}
                      {canCreateCohorts && cohort.status === "ready" ? (
                        <form action={scheduleCohort} className="mt-3 grid min-w-[220px] gap-2 text-left">
                          <input type="hidden" name="cohort_id" value={cohort.id} />
                          <label className="text-[10px] font-semibold text-ink/55">Start date and time<input required type="datetime-local" name="starts_at" className="mt-1 w-full rounded-lg border border-ink/15 px-2 py-2 text-xs" /></label>
                          <label className="text-[10px] font-semibold text-ink/55">End date and time<input required type="datetime-local" name="ends_at" className="mt-1 w-full rounded-lg border border-ink/15 px-2 py-2 text-xs" /></label>
                          <button type="submit" className="rounded-full bg-forest px-3 py-2 text-[10px] font-semibold text-white hover:bg-[#104b3c]">Schedule cohort</button>
                        </form>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            ) : <EmptyState title="No cohorts yet" text="Cohorts will appear here after they are created for participating schools." />}
          </section>
        </>
      )}
    </PortalShell>
  );
}

function Metric({ label, value, detail }: { label: string; value: number; detail: string }) {
  return <div className="rounded-2xl border border-ink/10 bg-white p-5 shadow-soft"><p className="text-xs font-semibold text-ink/50">{label}</p><p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p><p className="mt-1 text-xs text-ink/45">{detail}</p></div>;
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="mt-4 rounded-2xl border border-dashed border-ink/20 bg-white/60 p-8 text-center"><h3 className="font-semibold">{title}</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink/55">{text}</p></div>;
}
