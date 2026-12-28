# Database migrations

This directory contains ordered Supabase PostgreSQL migrations.

## Applying migrations

1. Create a Supabase project and configure its project URL and public anon key in the application environment.
2. Install and authenticate the Supabase CLI on a trusted development machine.
3. Link the CLI to the intended Supabase project.
4. Review the SQL migration and the organisation's privacy/safeguarding requirements.
5. Apply migrations with `supabase db push`.

Do not paste database passwords, service-role keys, or access tokens into chat or commit them to Git.

## Initial core schema

The ordered migrations establish organisations, profiles, organisation and school memberships, schools, trades, cohorts, student profiles, and cohort enrolments. Follow-up migrations narrow school-level student PII access to `school_admin`, permit students with provisioned profiles to browse enrolling cohorts, add transactional readiness recalculation and aggregate readiness events, enforce cohort lifecycle and enrolment review transitions in PostgreSQL, and record application decisions in an append-only review audit table. Student profile and enrolment inserts use narrow column-level grants so clients cannot forge generated IDs, timestamps, review outcomes, or reviewer attribution. Cohort application opening and scheduling use role-checked database functions; direct authenticated cohort updates are revoked. Application decisions are limited to pending-review records and must record the authenticated reviewer. Row Level Security is enabled on every table.

The migration intentionally does not provide client-side writes for organisation or membership provisioning. Those operations must be performed by trusted server-side administration after the organisation confirms its onboarding and role-granting process.

School members can see their own school and cohort summaries. Only `school_admin` members can access identifiable student profiles and enrolment records for their school; ordinary `school_staff` members do not receive student PII. Authorised organisation programme roles also retain scoped review access. This is a protective baseline and still requires database-level RLS tests and formal safeguarding approval before production.

## Authentication setup

The application currently supports email/password sign-in for accounts that have already been provisioned. It does not expose public account creation yet.

For an initial development environment:

1. Enable the Email provider in Supabase Authentication.
2. Create test users through the Supabase dashboard or a trusted invitation workflow.
3. Apply the core schema migration before testing portal routing; the user-profile trigger creates a matching `public.profiles` row when an Auth user is created.
4. Add the project URL and anon/public key to the deployment environment as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
5. Keep service-role credentials out of browser bundles and source control. They are not required for the current sign-in flow.

Organisation and school memberships must be provisioned through a trusted administrative process. Do not grant roles by accepting a role name from a browser form. The student application flow is available only to accounts that already have a provisioned student profile; public student sign-up, trusted invitation automation, and password recovery are not implemented yet.
