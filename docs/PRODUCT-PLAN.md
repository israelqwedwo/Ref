# Product Plan

## 1. Product vision

Build a secure vocational training programme platform connecting the organisation, participating schools, and students. It supports the full programme lifecycle: school onboarding, cohort creation, student applications, verification, cohort readiness, training delivery, attendance, completion, evidence, funding, and impact reporting.

The public website is the programme's communication and discovery layer. Authenticated portals are the operational system of record.

## 2. Confirmed product decisions

- Three user groups: organisation users, school users, and students.
- Each group has a dedicated, role-appropriate authenticated experience.
- A school can have multiple active cohorts simultaneously.
- Every cohort has its own trade, target, enrolments, readiness state, schedule, facilitator, attendance, and outcomes.
- The default cohort target is 15 verified student enrolments. Authorised organisation users can change it per cohort.
- Only eligible, verified enrolments count towards readiness.
- Guardian phone is optional and collected only when operationally necessary. It is not a substitute for legally required consent or safeguarding processes.
- Email is the first external notification channel. WhatsApp and SMS are later integrations.
- Payments are processed through a provider such as Paystack only after server-side verification.

## 3. User groups and permissions

### Organisation portal

Use permission-based roles rather than a single all-powerful account.

- Owner / Super Admin: organisation settings, staff access, roles, and high-impact configuration.
- Programme Administrator: schools, cohorts, enrolments, training, evidence, and operational reports.
- Reviewer: school applications and student enrolments within assigned scope.
- Finance / Fundraising: donations, payment records, partner enquiries, and financial reports.
- Facilitator: assigned training sessions, attendance lists, and permitted training records.

A user may hold more than one role where explicitly granted. Sensitive actions must be audited.

### School portal

- School Administrator / Contact: manages the school's profile, views its cohorts, submits student applications or invitations, monitors progress, and sees schedules and announcements.
- Additional school staff may be invited and assigned limited permissions.
- School users can only access records belonging to their own school.
- School users cannot approve their own school application or grant themselves organisation permissions.
- Student verification by school staff is an explicit permission granted by the organisation, not an automatic privilege.

### Student portal

- Students can register, manage permitted profile details, apply to an available cohort, view application status, and access relevant schedules, announcements, attendance/completion information, and certificates.
- Students can only view their own personal records.
- Students cannot self-verify or set an enrolment to verified.
- Account recovery must not expose whether another person's account exists.

## 4. Public website

Planned sections:

1. Home: programme purpose, verified impact figures, featured trades, schools nearing readiness, and clear calls to action.
2. Our Trades: Refrigeration, Cold Room, and Air Conditioning Installation & Servicing. Content is editable by authorised staff.
3. Schools & Progress: approved schools and safe aggregate progress by cohort.
4. Impact & Evidence: reviewed reports, photos, videos, certificates, and completed programme stories.
5. Partner With Us: partnership information and enquiry form.
6. Donate: one-time donation and clearly described programme, school, or cohort support options.
7. Apply: separate school application and student registration paths.
8. About / Contact / Policies: organisation information, contact channels, privacy notice, safeguarding information, and terms.

Public pages must not expose student names, phone numbers, guardian details, application records, private documents, or exact attendance lists. Public progress is shown only for cohorts and schools approved for publication.

## 5. Core operational workflows

### 5.1 School onboarding

1. A representative submits a school application.
2. The application enters PENDING_REVIEW.
3. An authorised organisation reviewer approves, rejects, or requests changes.
4. On approval, the school receives access to its portal and may be enabled for cohort creation/enrolment.
5. The organisation can suspend or archive a school with a recorded reason.

### 5.2 Cohort creation and management

1. An authorised organisation user creates a cohort under an approved school.
2. The cohort receives a unique identifier, trade, title, target (default 15), enrolment window, and status.
3. The organisation may create multiple active cohorts for the same school, including different trades or programme cycles.
4. Each cohort independently tracks enrolments, readiness, schedule, facilitator, attendance, completion, and evidence.
5. Cohort targets and eligibility rules are versioned or snapshotted so historical reports remain explainable if settings later change.

Suggested cohort states:

- DRAFT
- ENROLLING
- READY
- SCHEDULED
- IN_PROGRESS
- COMPLETED
- CANCELLED
- ARCHIVED

Readiness is derived from verified eligible enrolments, but operational status is not a count-only field. When the threshold is reached during enrolment, the cohort becomes READY and readiness notifications are queued. If the verified count falls below target before scheduling, readiness is recalculated and the cohort returns to ENROLLING. If the count falls after scheduling, do not silently cancel the session: flag a shortfall and notify an administrator for a recorded decision.

### 5.3 Student registration and cohort enrolment

Separate the student identity/profile from a cohort enrolment.

1. A student creates an account and provides minimum required profile information.
2. The student selects an open cohort or follows a school-issued application link.
3. The application creates a PENDING_REVIEW enrolment.
4. An authorised reviewer checks eligibility and records a decision and reason.
5. Approved enrolments become VERIFIED and count towards that cohort's target.
6. Students may have separate enrolments in different cohorts over time, subject to programme rules. Prevent duplicate active enrolments in the same cohort.
7. Withdrawal, rejection, waitlisting, attendance, and completion are distinct states/events.

Suggested enrolment states:

- PENDING_REVIEW
- VERIFIED
- WAITLISTED
- REJECTED
- WITHDRAWN
- ATTENDED
- COMPLETED
- NO_SHOW

Attendance and completion should be recorded as separate facts where possible, rather than overwriting the verification decision. The final implementation must keep state transitions internally consistent and auditable.

### 5.4 Training delivery

- A cohort can have one or more scheduled sessions.
- Store venue, start/end time, facilitator(s), trade, and operational notes.
- Record attendance per student per session, with an authorised recorder and timestamp.
- Record completion separately from attendance.
- Support cancellation/rescheduling with reasons and notifications.
- Link training records and evidence to the cohort and school.

### 5.5 Cohort readiness notifications

When verified eligible enrolments reach the target:

- Mark the cohort READY using a server-side transaction or database-backed operation.
- Create an idempotent readiness event so repeated updates do not send duplicate notifications.
- Notify designated organisation programme contacts and the school's authorised contact.
- Suggested message: “Your cohort is ready. Let's schedule the training.”
- Record channel, recipient, delivery status, retry count, and timestamps.
- Recalculate readiness when an enrolment ceases to qualify.

### 5.6 Donations and partnerships

Keep donation and partnership workflows distinct.

- Donations support general programme operations, a school, or a specific cohort.
- A donation pledge is not a completed payment.
- Payment status is confirmed only after server-side provider verification.
- Store provider references and transaction status; never store card details.
- Partnership enquiries have their own status, owner, notes, and follow-up history.
- Clearly explain restrictions and intended use of designated contributions.

### 5.7 Evidence and publishing

- Upload evidence into private storage by default.
- Attach evidence to a school, cohort, session, report, or outcome.
- Require an authorised reviewer to approve publication.
- Keep consent/permission records associated with identifiable photos or media where required.
- Public delivery uses approved assets or controlled public URLs; never expose private storage paths or student records.
- Support captions, dates, categories, attribution, and withdrawal/unpublishing.

## 6. Main dashboard capabilities

### Organisation dashboard

- Schools by application and participation status.
- Active cohorts by status and trade.
- Verified enrolment versus target.
- Cohorts ready to schedule and upcoming sessions.
- Attendance and completion summaries.
- Outstanding reviews and operational tasks.
- Donation and partnership pipeline.
- Evidence awaiting review.
- Exportable reports with role-based access.

### School dashboard

- School profile and approval status.
- All cohorts for that school, with independent progress.
- Student application/enrolment status within the school.
- Upcoming sessions and announcements.
- Requests for profile corrections or support.

### Student dashboard

- Personal profile and application history.
- Current enrolment status per cohort.
- Relevant schedule and announcements.
- Attendance/completion records and available certificates.
- Privacy-conscious account and consent settings.

## 7. Data and reporting principles

Core records include organisation and user accounts, role assignments and school memberships, schools and school applications, cohorts and cohort configuration history, student profiles and cohort enrolments, training sessions, facilitators, attendance and outcomes, notifications and delivery attempts, donations, payment transactions, partnership enquiries, evidence assets, publication approvals, consent records, and audit events.

Reports must distinguish registered, verified, attended, and completed students. These are not interchangeable impact measures. Exports containing personal information are permission-controlled and audited.

## 8. Non-functional requirements

- Mobile-first, responsive interfaces suitable for low-bandwidth use.
- Accessible forms, navigation, contrast, labels, and keyboard interaction.
- Clear validation and helpful recovery from failed submissions.
- Secure authentication, server-side authorisation, and database row-level security.
- Auditable administrative actions.
- Backups and documented recovery procedures.
- Privacy by design, data minimisation, retention limits, and safeguarding processes.
- Reliable notification retries and idempotent background operations.
- Automated tests for permissions, cohort calculations, and critical workflows.

## 9. Delivery roadmap

### Phase 0 — Product and technical foundation
- Confirm requirements and terminology.
- Establish application structure, linting, formatting, environment validation, and CI.
- Define roles, permissions, and data boundaries.
- Approve the initial data model and security approach.

### Phase 1 — Core platform
- Public website shell and content structure.
- Authentication and role-based portals for organisation, school, and student users.
- School application and review.
- Multiple cohort creation and management.
- Student registration and cohort enrolment.
- Verification and cohort progress/readiness engine.

### Phase 2 — Training operations
- Scheduling and rescheduling.
- Facilitator assignments.
- Attendance and completion records.
- Notifications and activity centre.
- Evidence uploads and review workflow.

### Phase 3 — Funding and impact
- Donation and partnership workflows.
- Paystack integration and verified payment records.
- Impact dashboard and secure exports.
- Public impact stories and approved evidence publishing.

### Phase 4 — Hardening and launch
- End-to-end, accessibility, security, and performance testing.
- Data protection and safeguarding review.
- Deployment, monitoring, backups, and recovery.
- Administrator and school onboarding guides.

## 10. Launch acceptance criteria

- Organisation, school, and student accounts have correctly separated permissions.
- A school can have multiple active cohorts without their records or counts mixing.
- A student can apply to a specific cohort and cannot verify themselves.
- Only verified eligible enrolments count towards that cohort's target.
- Readiness is recalculated correctly after verification and withdrawal.
- Duplicate readiness notifications are prevented.
- Public pages expose no private student or guardian information.
- School users cannot access another school's records.
- Critical administrative changes are audited.
- Main workflows work on mobile and have automated tests.
