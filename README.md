# Vocational Training Cohort Platform

A platform for coordinating vocational training programmes across schools, tracking student applications and verification, unlocking school cohorts, documenting training outcomes, and managing partner support and donations.

## Product goals

- Help schools apply to participate in vocational training programmes.
- Let students register under an approved school.
- Allow authorised administrators and teachers to verify student applications.
- Track verified enrolment against each school's cohort target.
- Automatically mark a school as ready when its verified count reaches its target.
- Notify the relevant administrators and school contact when a cohort is ready to schedule.
- Publish programme progress and reviewed impact evidence without exposing private student information.
- Accept partner enquiries and donations through secure payment and enquiry workflows.

## Initial programme

The initial trades are:

- Refrigeration
- Cold Room
- Air Conditioning (AC) Installation and Servicing

The default school cohort target is **15 verified students**. Administrators may adjust the target for an individual school.

## Core enrolment lifecycle

1. A school submits an application and remains pending until reviewed.
2. A student registers against a school and receives a `pending` status.
3. An authorised administrator or teacher reviews the application and marks the student `verified` or rejects it.
4. Only verified students count towards the school's cohort target.
5. When the verified count reaches or exceeds the target, the school automatically moves to `READY`.
6. The platform notifies the administrator and school contact: **“Your school is ready, let's schedule”.**
7. After the training, attendance and reviewed evidence are recorded and the school can be marked trained.

Progress should be displayed as a clear count, for example **11 / 15 verified**.

## Public experience

Planned public sections:

- **Home:** programme overview, impact numbers, and schools approaching cohort readiness.
- **Our Trades:** the vocational trades offered.
- **Schools & Progress:** school directory and verified cohort progress.
- **Impact & Evidence:** reviewed photos, reports, certificates, and past training outcomes.
- **Partner With Us:** partnership information and enquiry form.
- **Donate:** one-time donations and options to fund a school or a complete cohort.
- **Apply:** separate school application and student registration journeys.

Public pages must show only approved school information and safe aggregate progress. Student names, guardian contacts, application details, and other personal data must remain private.

## Administration

The administration workspace is expected to support:

- Reviewing, approving, or rejecting school applications.
- Editing school cohort targets and contact details.
- Reviewing, verifying, and filtering student applications.
- Viewing verified cohort progress and readiness.
- Scheduling training and marking it completed.
- Recording facilitators, attendance, photos, and evidence.
- Reviewing donation and partnership enquiries.
- Uploading and managing public-facing content and reviewed evidence.

Administrative actions must be protected by authentication and role-based permissions.

## Initial data model

The first domain model is expected to include:

- **Schools:** identity, name, location, school contact, phone, cohort target, and status.
- **Students:** name, age/class, school, optional guardian phone, trade interest, and enrolment status.
- **Trainings:** school, date, facilitator, attendance count, and evidence references.
- **Donations and Partners:** contact details, enquiry type, amount where applicable, and message.

The implementation may introduce supporting tables for users, roles, audit history, payment records, consent, notifications, and media metadata as required for security and maintainability.

## Technical direction

The proposed implementation direction is:

- Next.js App Router with TypeScript.
- Tailwind CSS with accessible, responsive UI components.
- Supabase PostgreSQL, Authentication, and Storage.
- Paystack for payment collection, with server-side payment verification.
- Email notifications first; WhatsApp or SMS integration can follow.
- Vercel for application hosting, subject to deployment requirements.

These choices should be validated during implementation rather than treated as irreversible decisions.

## Security and safeguarding principles

- Never expose privileged database or payment secrets in client-side code.
- Enforce authorisation and row-level security at the data layer.
- Keep student and guardian information private by default.
- Collect only information needed to administer the programme.
- Establish appropriate consent, access, and retention practices, particularly because applicants may be minors.
- Verify payment callbacks and webhook signatures on the server.
- Keep uploaded evidence private until an authorised reviewer approves publication.
- Record sensitive administrative actions in an audit trail.

## Delivery approach

1. Establish the application foundation and development conventions.
2. Design the database schema, authentication, roles, and access policies.
3. Build school applications and student registration.
4. Build administrative review and verification workflows.
5. Implement cohort progress, readiness automation, and notifications.
6. Add donations, partnerships, training records, and evidence management.
7. Complete accessibility, security, and end-to-end testing before deployment.

## Project status

**Status:** Initial repository foundation.

Detailed implementation decisions, environment setup, deployment instructions, and operational documentation will be added as the project develops.
