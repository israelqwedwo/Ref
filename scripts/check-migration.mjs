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

console.log(`Database migration checks passed (${coreTables.length} RLS-protected core tables and school PII access boundary).`);
