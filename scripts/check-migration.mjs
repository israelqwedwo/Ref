import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migrationPath = new URL(
  "../supabase/migrations/20261228000000_initial_core_schema.sql",
  import.meta.url,
);
const sql = readFileSync(migrationPath, "utf8");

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

console.log(`Database migration checks passed (${coreTables.length} RLS-protected core tables).`);
