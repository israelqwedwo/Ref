# Vocational Training Platform

A secure programme management platform connecting an organisation, participating schools, and students to practical vocational training.

The product combines a public impact website with three authenticated experiences: organisation administration, school management, and student self-service.

## Confirmed product model

- **Three user groups:** organisation administrators and staff, school users, and students each have role-appropriate accounts and dashboards.
- **Multiple cohorts per school:** a school may run multiple active cohorts at the same time. Each cohort has its own trade, target, enrolments, readiness state, schedule, facilitator, attendance, and outcomes.
- **Default target:** 15 verified student enrolments per cohort. Authorised organisation users may change the target for an individual cohort.
- **Readiness:** only eligible, verified enrolments count. Readiness is calculated independently for each cohort.
- **Student identity:** student profiles are separate from cohort enrolments, allowing a student to have a history of applications without mixing records between cohorts.
- **Privacy:** student and guardian details remain private. Public pages show only approved school information and safe aggregate progress.
- **Notifications:** email is the first external channel. WhatsApp and SMS are later integrations.
- **Funding:** donations and partnership enquiries are separate workflows. Payment confirmation must be verified server-side.

## Initial trades

- Refrigeration
- Cold Room
- Air Conditioning Installation and Servicing

## Product areas

### Public website

Home, Our Trades, Schools & Progress, Impact & Evidence, Partner With Us, Donate, Apply, About, Contact, and programme policies.

### Organisation portal

School applications, schools, cohorts, student enrolments, verification, training operations, facilitators, attendance, evidence review, donations, partnerships, reports, staff, roles, and settings.

### School portal

School profile, cohort overview, enrolment progress, student applications within the school's scope, schedules, and announcements.

### Student portal

Personal profile, cohort applications, application status, schedules, attendance and completion records, and certificates.

## Technology direction

- Next.js App Router and TypeScript
- Tailwind CSS
- Supabase PostgreSQL, Auth, and Storage
- Server-side authorisation and PostgreSQL Row Level Security (RLS)
- Paystack for donations after server-side verification
- Email notifications initially; WhatsApp/SMS later
- Vercel or another suitable Node hosting platform, subject to deployment review

## Repository structure

The application is being introduced under `src/app`. Domain modules, database migrations, tests, and operational documentation will be added incrementally as their boundaries are implemented.

## Local development

Requirements: Node.js 20.9 or newer and npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

The public application runs at `http://localhost:3000`.

Quality checks:

```bash
npm run lint
npm run typecheck
npm run build
```

Supabase variables are documented in `.env.example`. Do not commit real credentials. The service-role key, payment secrets, and email provider keys must remain server-only.

## Security and safeguarding principles

- Enforce permissions on the server and at the database layer; hiding UI controls is not authorisation.
- School users can only access their own school's records.
- Students can only access their own personal records.
- Students cannot verify themselves.
- Public endpoints must not expose student names, contact details, guardian information, application records, or private evidence.
- Collect only the information needed to operate the programme.
- Define suitable consent, safeguarding, and retention practices before onboarding minors.
- Keep uploaded evidence private until reviewed and approved for publication.
- Record sensitive administrative changes in an audit trail.
- Verify payment webhooks and transactions on the server; never trust a browser redirect as proof of payment.

## Project documentation

- [Product plan](docs/PRODUCT-PLAN.md)
- [Technical architecture](docs/ARCHITECTURE.md)

## Current implementation status

The repository contains the public site, Supabase authentication, protected organisation/school/student portals, role-scoped dashboards, organisation cohort creation and opening, student applications, an organisation review queue, readiness automation, and readiness-gated cohort scheduling. CI checks migration invariants, lint, TypeScript, and production build. The migrations have not yet been applied to a live Supabase project or exercised with database-level RLS/trigger tests. Trusted account provisioning, school application/approval, facilitator assignment, attendance, notifications, fundraising, and production deployment remain outstanding.
