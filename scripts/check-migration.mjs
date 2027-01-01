import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migrationPath = new URL(
  "../supabase/migrations/20261228000000_initial_core_schema.sql",
  import.meta.url,
);
const sql = readFileSync(migrationPath, "utf8");
const accessMigrationPath = new URL(
  "../supabase/migrations/20261229000000_school_student_access.sql",
  import.meta.url,
);
const accessSql = readFileSync(accessMigrationPath, "utf8");
const readinessMigrationPath = new URL(
  "../supabase/migrations/20261230000000_cohort_readiness.sql",
  import.meta.url,
);
const readinessSql = readFileSync(readinessMigrationPath, "utf8");
const lifecycleMigrationPath = new URL(
  "../supabase/migrations/20261231000000_cohort_lifecycle_guards.sql",
  import.meta.url,
);
const lifecycleSql = readFileSync(lifecycleMigrationPath, "utf8");
const reviewGuardPath = new URL(
  "../supabase/migrations/20270101000000_enrolment_review_guards.sql",
  import.meta.url,
);
const reviewGuardSql = readFileSync(reviewGuardPath, "utf8");
const reviewAuditPath = new URL(
  "../supabase/migrations/20270102000000_enrolment_review_audit.sql",
  import.meta.url,
);
const reviewAuditSql = readFileSync(reviewAuditPath, "utf8");
const enrolmentInsertPath = new URL(
  "../supabase/migrations/20270103000000_enrolment_insert_guards.sql",
  import.meta.url,
);
const enrolmentInsertSql = readFileSync(enrolmentInsertPath, "utf8");
const studentProfileInsertPath = new URL(
  "../supabase/migrations/20270104000000_student_profile_insert_guards.sql",
  import.meta.url,
);
const studentProfileInsertSql = readFileSync(studentProfileInsertPath, "utf8");

const schoolApplicationPath = new URL(
  "../supabase/migrations/20270106000000_school_application_review.sql",
  import.meta.url,
);
const schoolApplicationSql = readFileSync(schoolApplicationPath, "utf8");

const schoolStaffInvitationPath = new URL(
  "../supabase/migrations/20270107000000_school_staff_invitations.sql",
  import.meta.url,
);
const schoolStaffInvitationSql = readFileSync(schoolStaffInvitationPath, "utf8");

const facilitatorAttendancePath = new URL(
  "../supabase/migrations/20270108000000_facilitator_attendance.sql",
  import.meta.url,
);
const facilitatorAttendanceSql = readFileSync(facilitatorAttendancePath, "utf8");


const coreTables = [
  "organisations",
  "profiles",
  "organisation_memberships",
  "schools",
  "school_memberships",
  "trades",
  "cohorts",
  "student_profiles",
  "enrolments",
];

for (const table of coreTables) {
  assert.ok(
    sql.includes(`alter table public.${table} enable row level security;`),
    `RLS must be enabled on ${table}`,
  );
}

const dollarQuoteCount = sql.split("$$").length - 1;
assert.equal(dollarQuoteCount % 2, 0, "SQL dollar-quoted function bodies must be balanced");
assert.ok(!sql.includes("as $\n"), "Malformed SQL function opening delimiter found");
assert.ok(!sql.includes("\n$;"), "Malformed SQL function closing delimiter found");

const requiredInvariants = [
  "target_size integer not null default 15",
  "guardian_phone text check (guardian_phone is null",
  "public.is_org_programme_member(s.organisation_id)",
  "using (public.can_access_student(student_id))",
  "status = 'pending_review'",
  "grant insert on public.enrolments to authenticated",
  "reviewed_by = (select auth.uid())",
  "from anon, authenticated;",
];

for (const invariant of requiredInvariants) {
  assert.ok(sql.includes(invariant), `Missing database invariant: ${invariant}`);
}

assert.ok(
  !sql.includes('create policy "organisation members can manage trades"'),
  "Shared trade catalogue must not have tenant-wide write access",
);
assert.ok(
  !sql.includes("grant insert, update, delete on public.trades"),
  "Authenticated tenants must not receive shared trade catalogue write grants",
);

assert.ok(
  accessSql.includes("sm.role = 'school_admin'"),
  "Only school administrators may access student PII through school membership",
);
assert.ok(
  accessSql.includes("sm.user_id = (select auth.uid())"),
  "School PII access must be scoped to the authenticated school administrator",
);
assert.ok(
  !accessSql.includes("public.is_school_member(s.id)"),
  "General school membership must not grant student PII access",
);
assert.ok(
  accessSql.includes("status = 'enrolling'"),
  "Student cohort discovery must be limited to cohorts accepting applications",
);
assert.ok(
  accessSql.includes("students can view cohorts accepting applications"),
  "A dedicated student cohort discovery policy must exist",
);

assert.ok(
  readinessSql.includes("for update;"),
  "Readiness recalculation must lock the cohort row before counting verified enrolments",
);
assert.ok(
  readinessSql.includes("e.status = 'verified'"),
  "Only verified enrolments may count toward cohort readiness",
);
assert.ok(
  readinessSql.includes("v_verified >= v_target"),
  "A cohort must reach its configured target before becoming ready",
);
assert.ok(
  readinessSql.includes("status = 'enrolling'"),
  "A pre-scheduled cohort must reopen enrolment if verified count drops below target",
);
assert.ok(
  readinessSql.includes("shortfall_flag = true"),
  "Scheduled and in-progress cohorts must be flagged when they fall below target",
);
assert.ok(
  readinessSql.includes("create table public.cohort_readiness_events"),
  "Readiness transitions must be recorded in a dedicated event table",
);
assert.ok(
  readinessSql.includes("alter table public.cohort_readiness_events enable row level security;"),
  "Readiness event records must be protected by RLS",
);

assert.ok(
  lifecycleSql.includes("revoke insert, update, delete on public.cohorts from authenticated;"),
  "Authenticated tenants must not directly mutate or delete cohort lifecycle records",
);
assert.ok(
  lifecycleSql.includes("grant insert (school_id, trade_id, title, target_size, created_by)"),
  "Cohort creation must use a narrow insert-column grant",
);
assert.ok(
  lifecycleSql.includes("and status = 'draft'"),
  "Cohort creation must always start in draft status",
);
assert.ok(
  lifecycleSql.includes("open_cohort_for_applications"),
  "Opening applications must use a guarded database function",
);
assert.ok(
  lifecycleSql.includes("schedule_cohort"),
  "Scheduling must use a guarded database function",
);
assert.ok(
  lifecycleSql.includes("m.role in ('owner', 'super_admin', 'programme_admin')"),
  "Cohort lifecycle functions must validate manager roles in the database",
);
assert.ok(
  lifecycleSql.includes("s.application_status = 'approved'"),
  "Cohorts may only be created for approved schools",
);
assert.ok(
  lifecycleSql.includes("created_by = (select auth.uid())"),
  "Cohort creation must attribute the creator to the authenticated user",
);
assert.ok(
  lifecycleSql.includes("t.id = trade_id and t.is_active"),
  "Cohorts may only use active catalogue trades",
);
assert.ok(
  lifecycleSql.includes("v_status <> 'ready'"),
  "Only ready cohorts may be scheduled",
);

assert.ok(
  reviewGuardSql.includes("old.status <> 'pending_review'"),
  "Only pending applications may receive a review decision",
);
assert.ok(
  reviewGuardSql.includes("new.status not in ('verified', 'waitlisted', 'rejected')"),
  "Application review decisions must use the approved state transitions",
);
assert.ok(
  reviewGuardSql.includes("new.reviewed_by is distinct from (select auth.uid())"),
  "Review actor attribution must match the authenticated reviewer",
);
assert.ok(
  reviewGuardSql.includes("create trigger enrolments_guard_review_transition"),
  "The application review guard must run on every enrolment update",
);

assert.ok(
  reviewAuditSql.includes("create table public.enrolment_review_events"),
  "Application decisions must be captured in an audit table",
);
assert.ok(
  reviewAuditSql.includes("alter table public.enrolment_review_events enable row level security;"),
  "Application review audit records must be protected by RLS",
);
assert.ok(
  reviewAuditSql.includes("after update of status on public.enrolments"),
  "Application review audit events must be written from the database transition",
);
assert.ok(
  reviewAuditSql.includes("new.reviewed_by"),
  "Application review audit events must preserve reviewer attribution",
);

assert.ok(
  enrolmentInsertSql.includes("revoke insert on public.enrolments from authenticated;"),
  "Student inserts must not retain table-wide enrolment privileges",
);
assert.ok(
  enrolmentInsertSql.includes("grant insert (cohort_id, student_id, application_note)"),
  "Student applications may only set their cohort, own student profile, and application note",
);

assert.ok(
  studentProfileInsertSql.includes("revoke insert on public.student_profiles from authenticated;"),
  "Student profiles must not retain table-wide insert privileges",
);
assert.ok(
  studentProfileInsertSql.includes("grant insert (\n  user_id,\n  full_name,"),
  "Student profile inserts must be limited to approved profile fields",
);


assert.ok(
  schoolApplicationSql.includes("application_status = 'pending_review'"),
  "School applications must begin in pending review",
);
assert.ok(
  schoolApplicationSql.includes("m.role in ('owner', 'super_admin', 'programme_admin')"),
  "Only programme managers may register school applications",
);
assert.ok(
  schoolApplicationSql.includes("m.role in ('owner', 'super_admin', 'programme_admin', 'reviewer')"),
  "Only authorised programme members may review school applications",
);
assert.ok(
  schoolApplicationSql.includes("new.application_status not in ('approved', 'rejected')"),
  "School applications must use guarded approval or rejection transitions",
);
assert.ok(
  schoolApplicationSql.includes("new.reviewed_by is distinct from (select auth.uid())"),
  "School review actor attribution must match the authenticated reviewer",
);
assert.ok(
  schoolApplicationSql.includes("grant insert ("),
  "School application intake must use a narrow insert-column grant",
);
assert.ok(
  schoolApplicationSql.includes("grant update ("),
  "School application decisions must use a narrow update-column grant",
);


assert.ok(
  schoolStaffInvitationSql.includes("where status in ('pending', 'sent')"),
  "A school email must not receive duplicate active invitations",
);
assert.ok(
  schoolStaffInvitationSql.includes("role in ('school_admin', 'school_staff')"),
  "School invitation roles must be restricted to supported school roles",
);
assert.ok(
  schoolStaffInvitationSql.includes("alter table public.school_staff_invitations enable row level security;"),
  "School invitation records must have RLS enabled",
);
assert.ok(
  schoolStaffInvitationSql.includes("revoke all on public.school_staff_invitations from anon, authenticated;"),
  "School invitation records must not be accessible to browser roles",
);
assert.ok(
  schoolStaffInvitationSql.includes("invited_by uuid not null references public.profiles(id)"),
  "Every school invitation must retain the administrator who initiated it",
);

console.log(`Database migration checks passed (${coreTables.length} RLS-protected core tables, privacy boundaries, readiness automation, guarded transitions, and review audit).`);


assert.ok(
  facilitatorAttendanceSql.includes("create table public.cohort_facilitators"),
  "Cohort facilitator assignments must have a dedicated table",
);
assert.ok(
  facilitatorAttendanceSql.includes("m.role = 'facilitator'"),
  "Only organisation members with the facilitator role may be assigned",
);
assert.ok(
  facilitatorAttendanceSql.includes("create table public.cohort_sessions"),
  "Cohort delivery sessions must have a dedicated table",
);
assert.ok(
  facilitatorAttendanceSql.includes("create table public.attendance_records"),
  "Attendance must be recorded per session and student",
);
assert.ok(
  facilitatorAttendanceSql.includes("e.status = 'verified'"),
  "Attendance may only be recorded for verified cohort students",
);
assert.ok(
  facilitatorAttendanceSql.includes("public.is_assigned_cohort_facilitator(cs.cohort_id)"),
  "Facilitator attendance access must be limited to assigned cohorts",
);
assert.ok(
  facilitatorAttendanceSql.includes("alter table public.attendance_records enable row level security;"),
  "Attendance records must have RLS enabled",
);
assert.ok(
  facilitatorAttendanceSql.includes("from anon, authenticated;"),
  "Attendance tables must use explicit grants rather than default privileges",
);
assert.ok(
  facilitatorAttendanceSql.includes("e.status = 'verified'\n          and public.is_assigned_cohort_facilitator(c.id)"),
  "Facilitators may access student identity only for verified students in assigned cohorts",
);
