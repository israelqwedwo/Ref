# Technical Architecture

## 1. Architecture goals

Support three user groups, multiple concurrent cohorts per school, strict privacy boundaries, auditable operations, and future integrations without coupling core workflows to one notification or payment provider.

Use a modular monolith initially: one deployable web application with clearly separated domain modules and server-side services. This is simpler to build and operate than microservices while allowing future extraction if scale requires it.

## 2. Proposed stack

- Application: Next.js App Router and TypeScript.
- UI: Tailwind CSS with accessible reusable components.
- Database: Supabase-managed PostgreSQL.
- Authentication: Supabase Auth, with application-managed role and membership records.
- Authorisation: server-side permission checks plus PostgreSQL Row Level Security (RLS).
- File storage: Supabase Storage, private buckets by default.
- Payments: Paystack through server-side initiation and webhook verification.
- Email: provider adapter; choose a provider after sender-domain and operational requirements are confirmed.
- WhatsApp/SMS: later provider adapters; initial core workflows must not depend on them.
- Hosting: Vercel or another supported Node hosting provider, selected after environment and budget review.
- Testing: unit/integration tests for domain rules, database/RLS tests, and browser end-to-end tests.

Pin compatible dependency versions and commit the lockfile. Avoid adding packages without a clear purpose and maintenance assessment.

## 3. Application modules

- auth: sessions, identity, account recovery.
- access: roles, permissions, organisation and school memberships.
- schools: applications, profiles, contacts, approval lifecycle.
- cohorts: cohort configuration, enrolment windows, targets, readiness.
- students: student profiles and privacy-sensitive data.
- enrolments: applications, verification, waitlists, withdrawal.
- training: schedules, facilitators, sessions, attendance, completion.
- notifications: event records, templates, provider adapters, retries.
- fundraising: donations, payment attempts, verified transactions.
- partnerships: enquiries, follow-up and status.
- evidence: uploads, metadata, review, consent and publication.
- reporting: aggregate dashboards and controlled exports.
- audit: append-only audit-event creation and authorised review.
- content: public pages, trades, impact stories and site settings.

Keep domain rules in server-side services rather than duplicating them across UI components or route handlers.

## 4. Identity, roles, and access model

Use Supabase Auth for authentication. Do not treat user-editable profile metadata as an authority source for permissions.

Suggested relational model:

- profiles: application profile linked one-to-one to auth.users.
- organisations: programme-owning organisation.
- organisation_memberships: user, organisation, role, status.
- school_memberships: user, school, role, status.
- student_profiles: user link where applicable plus student-specific fields.

Suggested organisation roles: OWNER, PROGRAMME_ADMIN, REVIEWER, FINANCE, FACILITATOR.

Suggested school roles: SCHOOL_ADMIN, SCHOOL_STAFF.

Student permissions are scoped to the authenticated student's own records.

Prefer explicit permission checks such as schools.read, schools.approve, cohorts.manage, enrolments.verify, training.manage, finance.read, and evidence.publish over scattered role-name comparisons. Role-to-permission mappings should be centrally defined and tested.

Every query and mutation must derive the user's scope from a trusted server-side session and database membership. Never accept a school ID, user ID, role, or organisation ID from the browser as proof of authority.

## 5. Domain model

The key modelling decision is to separate a school from a cohort and a student profile from a cohort enrolment.

### Core entities

- organisations
- profiles
- organisation_memberships
- schools
- school_applications
- school_memberships
- trades
- cohorts
- cohort_enrolments
- student_profiles
- training_sessions
- session_facilitators
- attendance_records
- completion_records
- notifications
- notification_attempts
- donations
- payment_transactions
- partnership_enquiries
- evidence_assets
- evidence_reviews
- consent_records
- audit_events

### Relationship outline

- One organisation manages many schools.
- One school has many school memberships.
- One school has many cohorts.
- One cohort belongs to exactly one school and one trade definition.
- One cohort has many enrolments.
- One student profile can have many enrolments over time.
- One cohort has many training sessions.
- One session has many attendance records.
- One student may have attendance records across sessions in their cohort.
- Cohorts, sessions, schools, and outcomes can reference evidence assets.
- Donations may support the general programme, a school, or a cohort.
- Users may have organisation membership, school membership, student identity, or more than one explicitly permitted relationship.

### Cohort fields

At minimum:

- id
- organisation_id
- school_id
- trade_id
- name / programme cycle label
- target_number default 15, with a database check constraint greater than zero
- status
- enrolment_opens_at and enrolment_closes_at
- created_by, created_at, updated_at
- ready_at, scheduled_at, completed_at where useful

Do not store a mutable verified_count as the source of truth. Compute it from qualifying enrolments or maintain a transactionally updated aggregate with reconciliation tests. Define qualifying enrolment states centrally.

### Cohort enrolment fields

At minimum:

- id
- cohort_id
- student_profile_id
- status
- applied_at
- reviewed_at and reviewed_by
- decision_reason with restricted access
- withdrawn_at and withdrawal_reason
- timestamps

Add a unique constraint or partial unique index preventing duplicate active enrolments for the same student and cohort. The model supports a student enrolling in different cohorts over time; programme policy may restrict simultaneous enrolments.

### Student privacy

Keep student personal data in protected tables. Public progress endpoints return only approved school/cohort labels and aggregate counts. Avoid embedding personal data in public metadata, URLs, logs, analytics events, or notification payloads.

Guardian contact is nullable and optional. Store it only when there is a clear operational purpose and approved retention policy. Define age-related and consent fields only after the safeguarding workflow is agreed; a checkbox alone may not be sufficient for minors.

## 6. Cohort readiness engine

Readiness is a server-side domain operation, not a client-side calculation or browser-triggered status update.

A verification or withdrawal operation should run as a database transaction:

1. Authorise the actor for the cohort and enrolment.
2. Validate the requested transition.
3. Update the enrolment and write an audit event.
4. Recalculate qualifying verified enrolments for that cohort.
5. Compare the count with target_number.
6. Apply the defined cohort transition:
   - ENROLLING to READY when count reaches target.
   - READY back to ENROLLING if count falls below target before scheduling.
   - After scheduling, preserve the schedule and create an operational shortfall task for administrator review rather than silently reverting or cancelling.
7. Insert a readiness event and notification outbox record only on a genuine transition into readiness.
8. Commit atomically.

Use a unique idempotency key, such as cohort ID plus event type and readiness cycle, to prevent duplicate alerts. Start a new readiness cycle if a cohort drops below target and later qualifies again.

All status transitions must be validated by domain rules and recorded with actor, timestamp, previous value, new value, and reason.

## 7. Database security and RLS

RLS is mandatory for exposed tables. Policies must be designed around membership and ownership relationships.

- Anonymous users can read only explicitly published public content and safe aggregate views.
- Organisation users can access records only within their organisation and granted permissions.
- School users can access only their own school and permitted cohort/student operational data.
- Students can access only their own profile, enrolments, schedules, attendance, completion, and certificates.
- Sensitive finance, safeguarding, consent, and audit records require narrower permissions.
- Private storage buckets enforce equivalent access rules.
- Public aggregate views must not leak personal data through joins, very small group counts, or unfiltered query parameters.

Use server-side privileged credentials only in trusted server runtimes. Never expose Supabase service-role keys, Paystack secret keys, webhook secrets, or email provider credentials to the browser. Prefer user-scoped database access where possible; privileged operations require explicit permission checks before use.

RLS policies and database functions require automated tests for allowed and denied access paths.

## 8. Notifications and background work

Use a transactional outbox pattern:

- The business transaction writes a notification event/outbox record.
- A background worker or scheduled job claims pending records.
- Provider adapters send email initially, with WhatsApp/SMS later.
- Each attempt records provider, status, timestamps, and a safe error summary.
- Retries use bounded exponential backoff and dead-letter handling.
- Idempotency prevents duplicate sends for the same event and recipient.

Do not send external messages directly inside a database transaction. Notification failures must not undo successful student verification or cohort readiness.

## 9. Payments

- Create donation/payment intent on the server.
- Store an internal donation record and provider reference.
- Redirect to or present the provider checkout flow.
- Verify webhook signature using the raw request body and secret.
- Verify transaction status and amount/currency against the expected internal record using provider verification APIs where appropriate.
- Make webhook processing idempotent.
- Never trust a browser success redirect as proof of payment.
- Never store card numbers, CVVs, or other payment credentials.
- Separate pledges, initiated payments, successful payments, failed payments, refunds, and chargebacks.

Confirm Paystack availability, settlement currency, fees, supported payment methods, and organisation onboarding requirements before launch.

## 10. Evidence and file storage

- Private bucket by default.
- Validate file type, size, and upload permissions.
- Generate random object names; do not place student names or sensitive identifiers in object paths.
- Store metadata and ownership in the database.
- Require review before public publication.
- Serve private assets through short-lived authorised access.
- Maintain a process for consent withdrawal, unpublishing, retention, and deletion.
- Consider malware scanning and image metadata stripping before public release.

## 11. Auditability and observability

Audit at least:

- Role and membership changes.
- School approval, rejection, and suspension.
- Cohort target and status changes.
- Student verification, rejection, and withdrawal.
- Schedule and attendance changes.
- Evidence review and publication.
- Donation/payment adjustments and refunds.
- Data exports and sensitive record access where appropriate.

Audit events should be append-only for application roles. Do not log passwords, tokens, full payment payloads, guardian phone numbers, or unnecessary student personal data.

Add structured server logs, error monitoring, health checks, and operational alerts. Define backup frequency and restoration tests before launch.

## 12. Suggested repository structure

    /
    ├── app/
    │   ├── (public)/
    │   ├── (auth)/
    │   ├── organisation/
    │   ├── school/
    │   ├── student/
    │   └── api/
    ├── components/
    │   ├── ui/
    │   ├── public/
    │   ├── organisation/
    │   ├── school/
    │   └── student/
    ├── modules/
    │   ├── auth/
    │   ├── access/
    │   ├── schools/
    │   ├── cohorts/
    │   ├── students/
    │   ├── enrolments/
    │   ├── training/
    │   ├── notifications/
    │   ├── fundraising/
    │   ├── partnerships/
    │   ├── evidence/
    │   ├── reporting/
    │   └── audit/
    ├── lib/
    │   ├── supabase/
    │   ├── validation/
    │   ├── security/
    │   └── shared/
    ├── supabase/
    │   ├── migrations/
    │   ├── seed/
    │   └── tests/
    ├── tests/
    │   ├── unit/
    │   ├── integration/
    │   └── e2e/
    └── docs/

This is a proposed structure, not a requirement to create every directory immediately. Keep the first implementation small and introduce modules as functionality arrives.

## 13. Environment and secrets

Maintain a committed .env.example containing variable names and safe placeholders only. Keep local environment files, service keys, database passwords, webhook secrets, and provider credentials out of Git.

Use separate development, preview/staging, and production Supabase projects where practical. Apply migrations through reviewed, version-controlled SQL; do not rely on manual production dashboard edits as the only record of schema changes.

## 14. Architecture decisions to validate before implementation

- Organisation tenancy: whether the platform serves one organisation initially or multiple independent organisations. Model organisation ownership from the start even if only one organisation is provisioned.
- Trade catalogue: whether trades are fixed or editable by authorised administrators. Prefer a managed catalogue.
- Student identity and duplicate matching: define safe matching rules without exposing personal records.
- Minor safeguarding: establish age bands, consent, guardian contact purpose, retention, and staff access policy with the organisation.
- School verification authority: decide which school roles, if any, may verify student enrolments.
- Hosting and email provider: confirm budget, domain, sender authentication, and operational ownership.
- Payment operations: confirm donation model, currency, refunds, receipts, and legal/financial reporting requirements.

## 15. Implementation sequence

1. Create the Next.js TypeScript application, lint/typecheck/test scripts, environment validation, and CI.
2. Add Supabase client patterns for browser, server, and session handling.
3. Write initial migrations for organisations, profiles, memberships, schools, trades, cohorts, students, and enrolments.
4. Add RLS policies and automated policy tests before building data-heavy UI.
5. Implement central domain services and tests for school approval, enrolment review, cohort counts, and readiness transitions.
6. Build the three authenticated portal shells and public site.
7. Add training operations, notifications, evidence, and fundraising in staged modules.

Do not begin payment integration or public student evidence publishing before the relevant security, consent, and operational requirements are approved.
