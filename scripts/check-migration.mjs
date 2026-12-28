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
  assert.match(
    sql,
    new RegExp(`alter table public\\.${table} enable row level security;`),
    `RLS must be enabled on ${table}`,
  );
}

const dollarQuoteCount = (sql.match(/\\$\\$/g) ?? []).length;
assert.equal(dollarQuoteCount % 2, 0, "SQL dollar-quoted function bodies must be balanced");
assert.doesNotMatch(sql, /^as \\$$|^\\$;$/m, "Malformed SQL dollar-quote delimiters found");

assert.match(sql, /target_size integer not null default 15/);
assert.match(sql, /guardian_phone text check \\(guardian_phone is null/);
assert.match(sql, /public\\.is_org_programme_member\\(s\\.organisation_id\\)/);
assert.match(sql, /using \\(public\\.can_access_student\\(student_id\\)\\)/);
assert.match(sql, /status = 'pending_review'/);
assert.match(sql, /grant insert on public\\.enrolments to authenticated/);
assert.match(sql, /from anon, authenticated;/);

console.log(`Database migration checks passed (${coreTables.length} RLS-protected core tables).`);
