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

The first migration establishes organisations, profiles, organisation and school memberships, schools, trades, cohorts, student profiles, and cohort enrolments. Row Level Security is enabled on every table.

The migration intentionally does not provide client-side writes for organisation or membership provisioning. Those operations must be performed by trusted server-side administration after the organisation confirms its onboarding and role-granting process.

The initial policies are a security baseline, not a substitute for a full permission and safeguarding review. In particular, decide whether school staff should see identifiable student enrolment details before enabling school accounts in production.
