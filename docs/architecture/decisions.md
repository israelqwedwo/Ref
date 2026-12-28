# Architecture Decisions

This document records foundational decisions for the vocational training cohort platform. Decisions should change deliberately through reviewed updates rather than silently diverging between code and product behaviour.

## ADR-001: Three distinct account experiences

**Status:** Accepted

**Decision:** The platform serves organisation administrators, school users, and students. Each receives a dedicated experience with role-appropriate permissions.

**Consequences:**
- Authentication identity is separate from application-specific profile and membership records.
- Organisation roles and school memberships are modelled explicitly.
- Student access is restricted to the student's own profile, enrolments, schedule, attendance, and completion records.
- School access is scoped to the school or schools to which the user is assigned.
- Server-side authorisation and database row-level security both enforce these boundaries.

## ADR-002: A school can own multiple cohorts

**Status:** Accepted

**Decision:** A school is not itself a training intake. A school can have multiple active and historical cohorts. Each cohort owns its trade, target, enrolment window, status, readiness, schedule, facilitator, and training outcomes.

**Consequences:**
- Use a one-to-many relationship: School -> Cohort.
- Do not store a single mutable target or training status as the source of truth for all school activity.
- School dashboards aggregate cohort data.
- Cohort-level operations always identify the cohort explicitly.

## ADR-003: Student identity is separate from cohort enrolment

**Status:** Accepted

**Decision:** Model a student's account/profile separately from their application or enrolment in a cohort.

**Consequences:**
- A student can participate in different cohorts over time without duplicating identity data.
- A cohort enrolment stores status, reviewer, review timestamps, decision notes, and consent references.
- Enrolment uniqueness and concurrent active-enrolment rules must be enforced.
- Readiness counts enrolment records, not student profile rows.

## ADR-004: Readiness is derived from verified enrolments

**Status:** Accepted

**Decision:** The verified count is calculated from cohort enrolments. A cohort reaches readiness when its verified count is greater than or equal to its configured target while it is enrolling.

**Consequences:**
- Never trust a client-supplied count or editable progress percentage.
- Recalculate readiness transactionally when an enrolment changes count eligibility or when the target changes.
- Persist a readiness transition/event so notifications can be queued once and audited.
- If the count drops below target before scheduling, return the cohort to enrolling.
- If it drops after scheduling, flag a shortfall for administrator action rather than silently cancelling the schedule.

## ADR-005: Notifications are asynchronous and idempotent

**Status:** Accepted

**Decision:** Business transactions create notification events; delivery is handled by a retryable worker or queue.

**Consequences:**
- Notification failure must not roll back a valid verification or readiness transition.
- Store recipient, channel, template/version, delivery status, attempt count, and provider reference where available.
- Enforce idempotency for each business event, recipient, and channel.
- Start with email; add WhatsApp/SMS after the core workflow is stable.

## ADR-006: Public data is an explicit projection

**Status:** Accepted

**Decision:** Public pages consume approved public fields and aggregate counts, not unrestricted application tables.

**Consequences:**
- Student identities, guardian details, application notes, reviewer information, and private evidence never appear in public queries.
- School and cohort visibility requires explicit publication/approval.
- Public aggregate queries are tested for privacy leakage.

## ADR-007: Payment confirmation is server-authoritative

**Status:** Accepted

**Decision:** A donation is marked paid only after trusted server-side verification with the payment provider.

**Consequences:**
- Store payment attempts and provider references separately from donation intentions and allocations.
- Verify webhook signatures and reconcile provider status.
- Never trust browser redirects as proof of payment.
- Keep secret keys server-side and make webhook processing idempotent.

## ADR-008: Evidence is private until approved

**Status:** Accepted

**Decision:** Uploaded training evidence is private by default and requires authorised review before public publication.

**Consequences:**
- Store media metadata, uploader, cohort/training relationship, consent/publication status, and review history.
- Use private storage and controlled access for original files.
- Public delivery uses only approved evidence and respects consent and safeguarding rules.

## Initial relationship outline

~~~mermaid
erDiagram
  SCHOOL ||--o{ COHORT : runs
  SCHOOL ||--o{ SCHOOL_MEMBERSHIP : has
  USER ||--o{ SCHOOL_MEMBERSHIP : joins
  USER ||--o| STUDENT_PROFILE : may_have
  STUDENT_PROFILE ||--o{ COHORT_ENROLMENT : submits
  COHORT ||--o{ COHORT_ENROLMENT : receives
  COHORT ||--o{ TRAINING : schedules
  TRAINING ||--o{ ATTENDANCE : records
  COHORT_ENROLMENT ||--o{ ATTENDANCE : has
  TRAINING ||--o{ EVIDENCE : documents
  USER ||--o{ AUDIT_EVENT : performs
  COHORT ||--o{ NOTIFICATION_EVENT : triggers
~~~

This is a conceptual relationship outline, not the final migration schema. Exact fields, constraints, indexes, and policies will be specified in the database design before implementation.
