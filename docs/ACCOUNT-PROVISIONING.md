# Account Provisioning and Onboarding

## Status

Design baseline for the first trusted onboarding increment. This document does not claim that invitations, account creation, or role provisioning are implemented.

## Security boundary

The public website must not let a visitor choose an organisation, school, or privileged role and immediately receive that access. Authentication proves who signed in; it does not prove that the person belongs to a school or organisation.

Organisation memberships and school memberships are privileged records. They must only be created by a trusted server-side workflow after the actor's authority and the invitation have been checked. Never accept a role, organisation ID, school ID, or user ID from a browser form as sufficient authority.

The Supabase service-role credential, if required by the selected Auth Admin operation, must exist only in server-side deployment secrets. It must never use a `NEXT_PUBLIC_` variable, enter a client bundle, be logged, or be committed.

## Organisation and school staff invitations

1. An authenticated organisation owner or authorised programme administrator opens the staff-invitation workflow.
2. The server resolves the actor with Supabase Auth and checks the actor's active organisation membership and permitted role. The server derives the organisation scope from that membership rather than trusting a submitted organisation ID.
3. The inviter selects an allowed role from a server-defined allowlist. Finance, reviewer, facilitator, and administrator permissions must remain distinct.
4. The server validates the email address, normalises it, checks for an existing active invitation or membership, and creates a short-lived, single-use invitation record.
5. The invitation is sent through Supabase Auth or a trusted email provider. The invitation record stores its intended scope, role, expiry, creator, and lifecycle status; it must not store a raw bearer token.
6. The recipient verifies control of the invited email and completes authentication.
7. A server-side acceptance operation verifies the authenticated email, invitation status, expiry, intended scope, and one-time use before creating the membership.
8. The operation records the accepting user and timestamp, marks the invitation accepted atomically, and writes an audit event.
9. The new account is routed only to the portal justified by its newly provisioned membership.

School staff invitations follow the same pattern, but the server must confirm that the inviter has authority over the specific school. A school administrator must not be able to create organisation-wide or cross-school memberships.

## Student onboarding

Student self-registration is a separate workflow and must not create staff memberships. It should:

- Create or update only the authenticated student's own profile.
- Collect only data required for eligibility and programme delivery.
- Keep guardian contact optional unless the programme's safeguarding and eligibility rules require it.
- Capture guardian consent where required for minors, with a documented lawful basis and retention policy.
- Create an enrolment only for a cohort that is open to applications.
- Always create enrolments as `pending_review`; students cannot set their own status to `verified`.
- Prevent duplicate active applications to the same cohort.
- Avoid exposing student names, phone numbers, guardian details, or application records on public pages.

Before public student registration is enabled, the programme owner must approve the age rules, consent wording, data retention period, eligibility checks, and safeguarding escalation process.

## Required data model for the next increment

A dedicated `membership_invitations` table should include:

- UUID primary key.
- Invitation email in normalised form.
- Scope type and exactly one organisation or school scope.
- Allowed membership role.
- Secure token digest or provider invitation reference; never a raw token.
- Inviter user ID.
- Status: pending, accepted, expired, revoked.
- Expiry and accepted/revoked timestamps.
- Accepted user ID when completed.
- Created and updated timestamps.

The database must enforce valid scope combinations, allowed roles, and one-time acceptance. Invitation reads and writes must be restricted to authorised administrators and trusted server-side code. Any atomic acceptance function must validate the authenticated user and invitation constraints itself.

## Audit and abuse controls

- Rate-limit invitation creation by actor and destination.
- Avoid revealing whether an arbitrary email address already has an account.
- Expire invitations and support revocation.
- Make acceptance idempotent and safe under concurrent requests.
- Audit invitation creation, resend, revocation, acceptance, and role changes.
- Do not log invitation tokens, passwords, access tokens, or service-role credentials.
- Notify the inviter when an invitation is accepted or rejected, without disclosing unnecessary personal information.
- Add tests for cross-organisation access, cross-school access, expired invitations, replay, role escalation, email mismatch, and concurrent acceptance.

## Implementation gates

Do not enable this workflow in production until:

1. The Supabase project is connected and the migration has been applied in a non-production environment.
2. Database-level RLS and privilege tests cover organisation and school boundaries.
3. The organisation confirms who may invite each role.
4. The service-role operation is isolated to a server-only module and tested for accidental client exposure.
5. Email delivery, expiry, revocation, audit events, and abuse limits are verified.
6. Student safeguarding and consent requirements are approved separately.

## Current implementation boundary

The application currently supports sign-in for accounts provisioned outside the application. It does not yet create invitations, grant memberships, or offer public student registration. Keep that boundary until the trusted workflow and its database policies are implemented and tested.
