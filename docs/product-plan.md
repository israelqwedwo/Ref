# Product Plan

## 1. Product vision

Build a secure vocational training programme platform connecting the organisation, participating schools, students, funding partners, and training teams. It supports the full programme lifecycle: school onboarding, student applications, cohort formation, readiness, scheduling, training delivery, evidence, funding, and impact reporting.

The product is both a public impact website and an operational system. The operational system is the source of truth; public pages expose only approved content and safe aggregate information.

## 2. Confirmed product decisions

- Three account groups: organisation users, school users, and students, each with a dedicated experience.
- A school can have multiple active cohorts at the same time.
- Each cohort has its own trade, target, enrolments, readiness, schedule, facilitator, and training outcome.
- The default cohort target is 15 verified enrolments. An authorised organisation administrator may change the target per cohort.
- Guardian phone is optional as a contact field. Consent and safeguarding obligations are separate and cannot be bypassed because a phone number is optional.
- Only verified cohort enrolments count towards readiness.
- Public progress never exposes student identities, guardian contacts, or private application details.

## 3. User groups and permissions

### Organisation users

Initial roles:

- **Super administrator:** manages organisation settings, users, roles, and all programme records.
- **Programme administrator:** manages schools, cohorts, applications, schedules, training records, and reporting.
- **Student reviewer:** reviews and verifies student enrolments within assigned scope.
- **Finance/fundraising user:** manages donations, payment reconciliation, and partner enquiries.
- **Content editor:** manages public pages and evidence publication.

Permissions must be granular and enforced server-side. Users may hold multiple roles where authorised. Sensitive actions must be audited.

### School users

A school account is linked to an approved school through a membership record. School users can view their school's profile and cohorts, monitor enrolment counts, review student applications when explicitly authorised, submit school information corrections, and view confirmed schedules and outcomes.

School users cannot approve their own school, change cohort targets, access another school's records, or grant themselves privileges.

### Student users

Students have a dedicated, minimal portal to create or access their account, apply to an available cohort, view their own application status, receive relevant programme updates, and access their own attendance, completion, and certificate records.

Students must never browse other students' personal records. Registration must support age-appropriate safeguards, school-assisted applications, and any required guardian consent.

## 4. Core domain model

The system distinguishes a school from a cohort and a student profile from a cohort enrolment.

### Schools

A school stores identity, name, location, contact details, approval state, public visibility, and timestamps. School users are linked through school memberships.

### Cohorts

A cohort belongs to exactly one school and represents one distinct training intake. It stores a name/reference, school, trade/programme, target (default 15), enrolment window, operational status, readiness timestamp, schedule, facilitator, and training location.

A school may have multiple cohorts open, scheduled, in progress, completed, or archived concurrently, subject to organisation policy.

### Student profiles and cohort enrolments

A student profile holds account-linked identity and minimum necessary personal information. A separate cohort enrolment links a student to a specific cohort and stores application status, reviewer, review timestamp, decision notes, and relevant consent references.

This allows a student to participate in different cohorts over time without duplicating identity data. Prevent unintended duplicate active enrolments in the same cohort.

### Training delivery

A training record belongs to a cohort and stores schedule, facilitator(s), location, attendance, delivery status, outcomes, and evidence references. Attendance is recorded per enrolment, not only as an aggregate number, so reports can be reconciled.

### Funding and partners

Donations, payment attempts, verified payments, allocations, and partner enquiries are distinct records. A donation allocation is not proof of payment; payment status is confirmed server-side. Partnership enquiries are not automatically donations.

### Supporting records

Allow for organisation users and role assignments, school memberships, audit events, consent records, notifications, media/evidence metadata, certificates, and content management.

## 5. Lifecycle and business rules

### School lifecycle

Suggested states: pending review, approved, rejected, suspended, and archived.

Only approved schools can open cohorts for student applications or appear in public progress listings.

### Cohort lifecycle

Suggested operational states:

1. Draft
2. Enrolling
3. Ready
4. Scheduled
5. In progress
6. Completed
7. Cancelled
8. Archived

Readiness is based on verified enrolments compared with the cohort target. It is calculated from enrolment records, not from a manually editable counter.

- When verified enrolments reach the target while a cohort is enrolling, it transitions to ready.
- The transition creates one readiness event and queues notifications for authorised organisation recipients and the school's designated contact.
- Suggested notification: “Your school is ready, let's schedule”.
- If a verified student withdraws before scheduling and the count falls below target, the cohort returns to enrolling.
- If the cohort is already scheduled or in progress, a later shortfall is flagged for administrator review rather than silently undoing the schedule.
- Changing a target triggers a fresh readiness calculation.
- Notification delivery is idempotent and retryable; duplicate events must not create duplicate messages.

A cohort can be scheduled only through an authorised action. Reaching the target does not automatically choose a training date.

### Enrolment lifecycle

Suggested states: pending, verified, rejected, withdrawn, waitlisted, attended, and completed.

Transitions are permission-checked and audited. Only verified enrolments count towards readiness. Attendance and completion are recorded against the enrolment and training session.

### Public progress

Public progress shows safe aggregates such as 11 / 15 verified, only for approved schools and cohorts explicitly made public. It must not expose student names, application details, guardian information, or reviewer notes.

## 6. Public website

- **Home:** programme purpose, impact metrics, featured trades, schools approaching readiness, and calls to action.
- **Our Trades:** programme descriptions, learning outcomes, and eligibility information.
- **Schools & Progress:** approved schools and public cohort progress.
- **Impact & Evidence:** reviewed stories, reports, photographs, videos, and certificates with appropriate publication consent.
- **Partner With Us:** partnership information and enquiry form.
- **Donate:** one-time giving and clearly explained options for general support, a school, or a full cohort.
- **Apply:** separate school application and student application journeys.

Public content is editable by authorised content users and has review and publication states.

## 7. Portal experiences

### Organisation dashboard

Programme summary and alerts; school applications; school directory; cohort management; student enrolment review; readiness and scheduling; training delivery and attendance; donations and payments; partner enquiries; evidence review and publishing; reports and exports; user management; audit history; settings.

### School dashboard

School profile and memberships; all school cohorts with separate progress; student enrolment overview and permitted review actions; schedules; announcements; training outcomes.

### Student dashboard

Personal profile and privacy settings; available and submitted cohort applications; application status and next steps; confirmed schedule and announcements; personal attendance, completion, and certificate records.

## 8. Reporting and impact measurement

Report schools applied, approved, active, and trained; cohorts by status and trade; applications, verified enrolments, withdrawals, and waitlists; students scheduled, attended, and completed; attendance and completion rates; certificates issued; donations received and allocations; and training outcomes with reviewed evidence.

Reports support date, school, cohort, and trade filters. Start with CSV and PDF exports; add spreadsheet exports where useful. Public impact figures must come from approved, reconciled records.

## 9. Safeguarding, privacy, and security

- Use least-privilege access for all three account groups.
- Enforce authorisation on the server and through database row-level security.
- Keep student profiles and enrolments private by default.
- Collect only information needed to deliver the programme.
- Define age-appropriate account rules and guardian consent procedures before accepting minors.
- Keep guardian phone optional unless a documented operational or legal requirement makes it necessary.
- Record consent purpose, status, timestamp, and responsible party where applicable.
- Define retention, correction, and deletion procedures.
- Keep uploaded evidence private until reviewed and approved for publication.
- Restrict identifiable student photographs and stories to properly authorised publication.
- Audit verification decisions, role changes, target changes, schedule changes, payment reconciliation, and evidence publication.
- Keep privileged secrets server-side.
- Verify payment webhooks and provider references on the server before marking donations paid.

## 10. Technical direction

Proposed stack: Next.js App Router and TypeScript; Tailwind CSS and accessible reusable components; Supabase PostgreSQL, Authentication, and Storage; version-controlled database migrations; Paystack for Ghana-focused payment collection subject to account and product validation; email first with WhatsApp/SMS later; and Vercel or another suitable host after operational requirements are confirmed.

Architectural boundaries:

- The database is the source of truth for enrolments, readiness, payments, and training outcomes.
- Readiness is derived from verified enrolments and target values.
- Business-critical transitions run in trusted server/database code, not only in the browser.
- Notifications are queued and retried separately from the transaction that changes readiness.
- Payment status is updated only after trusted server-side verification.
- Public queries return only explicitly approved fields and aggregate data.

## 11. Delivery roadmap

### Phase 0 — Product and technical foundation

Confirm workflows, roles, status transitions, and safeguarding requirements. Establish the application structure, design system, environment conventions, CI checks, database migrations, and seed strategy.

### Phase 1 — Secure core

Authentication and role-based access; organisation user management; school applications and approval; school memberships; cohort creation and multiple-cohort support; student accounts and cohort applications; verification workflow and audit history; cohort progress and readiness transitions.

### Phase 2 — Training operations

Scheduling and facilitator assignment; student attendance and completion; school and student portals; notifications and delivery history; operational reports and exports.

### Phase 3 — Public impact and fundraising

Public website and content management; approved progress and impact evidence; partner enquiries; donation records; Paystack integration, webhook verification, and reconciliation; donation allocation and fundraising reporting.

### Phase 4 — Growth and optimisation

WhatsApp/SMS notifications; certificates and verification; advanced analytics and impact reports; additional trades and integrations; accessibility, security, performance, and operational reviews.

## 12. MVP acceptance criteria

1. Organisation administrators can create and approve schools.
2. A school can have multiple cohorts with independent targets and statuses.
3. School users can access only their school's permitted information.
4. Students can create accounts and apply to a specific open cohort.
5. Authorised reviewers can verify or reject enrolments, with an audit trail.
6. Only verified enrolments count towards cohort readiness.
7. Readiness is recalculated when enrolments or targets change.
8. Reaching the target produces one readiness event and notification workflow.
9. Public progress contains only approved aggregate data.
10. Student and guardian information is inaccessible to public users and unrelated schools.
11. Critical permissions and business rules are covered by automated tests.
12. Setup, environment variables, migrations, and deployment steps are documented.

## 13. Decisions requiring stakeholder confirmation

- Minimum age and exact guardian consent process.
- Whether school users can verify students or only recommend verification.
- Whether students may join more than one cohort at the same time.
- Whether cohorts have fixed enrolment windows and capacity limits beyond the target.
- Whether every cohort requires manual organisation approval.
- Mandatory notification recipients and channels.
- Donation allocation, refund, and restricted-fund policies.
- Evidence publication and photography consent rules.

## Current status

The repository contains the initial project README. This document records the confirmed product direction and proposed delivery plan; implementation has not yet started.
