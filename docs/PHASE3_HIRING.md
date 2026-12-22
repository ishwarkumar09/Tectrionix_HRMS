# Phase 3 — Hiring and employee lifecycle

Date: 22 Dec 2026  
Status: complete for the Phase 3 scope defined in `docs/PHASE0_AUDIT.md` and `docs/IMPLEMENTATION_CHECKLIST.md`.  
Later phases are not started.

This phase adds recruitment, onboarding, probation, and exit workflows. It reuses the existing employee create and status-change paths. It does not create a second employee table or a second task system.

## 1. Features implemented and reused

Reused without replacing:

- Employee create, duplicate work-email check, and employment history
- Employment status changes, including login block for inactive statuses
- Existing RBAC roles, server-side permission checks, audit logging, and organization date/timezone formatting
- Black-and-white UI, grouped tables, and existing form patterns
- Private file storage pattern used for employee documents and workforce attachments

Implemented in this phase:

- Job requisitions with approval, and postings opened from approved requisitions
- Candidate records, applications, and a controlled pipeline
- Interview scheduling and structured feedback
- Offers, acceptance, and hire from an accepted offer
- Hire creates one employee, links the candidate and offer, and starts onboarding
- Onboarding checklists with HR, manager, employee, and IT task owners
- Probation reviews for confirmation, extension, or a termination recommendation
- Resignation, HR termination, manager and HR review, clearance, and exit interview
- Employee self-service for My onboarding and My exit
- Private resume and offer-letter download for authorized hiring roles
- Global search for candidates and requisitions

Deferred by design:

- Offer email delivery
- Public careers site
- Background verification vendors
- Payroll treatment of final settlement
- Multi-organization tenancy

## 2. Routes

New:

- `/hiring/requisitions` and `/hiring/requisitions/[id]`
- `/hiring/postings`
- `/hiring/candidates` and `/hiring/candidates/[id]`
- `/hiring/interviews`
- `/hiring/offers`
- `/people/onboarding` and `/people/onboarding/[id]`
- `/people/my-onboarding`
- `/people/probation`
- `/people/exits` and `/people/exits/[id]`
- `/people/my-exit`
- `/api/hiring-files/[kind]/[id]` — authenticated resume or offer-letter download

Existing employee, attendance, leave, project, issue, report, settings, and notification routes remain.

## 3. Database

Migration: `drizzle/0012_phase3_hiring.sql`

New tables:

- `job_requisitions`
- `job_postings`
- `candidates`
- `candidate_applications`
- `application_events`
- `interviews`
- `interview_feedback`
- `job_offers`
- `onboarding_templates`
- `onboarding_template_tasks`
- `onboarding_cases`
- `onboarding_tasks`
- `probation_reviews`
- `exit_requests`
- `exit_clearance_items`
- `exit_interviews`

The migration also inserts the new permission keys, maps them to roles, and seeds the Standard joining onboarding template.

Schema now contains 71 tables. Existing employee, leave, attendance, project, and issue tables were not replaced.

## 4. Services, actions, and storage

- `src/services/employees/create.ts` — shared employee create path used by HR create and hire
- `src/services/employees/status.ts` — shared status change used by employee admin and exit completion
- `src/services/hiring/onboarding.ts` — start onboarding from the default template and complete the case when every task is done or skipped
- `src/lib/hiring-constants.ts` — pipeline transitions, probation date math, default onboarding tasks, and default clearance items
- `src/lib/document-storage.ts` — private hiring files under `storage/private/hiring-files`
- `src/actions/hiring/requisitions.ts`, `candidates.ts`, `interviews.ts`, `offers.ts`, `onboarding.ts`, `probation.ts`, and `exits.ts`

Pipeline stages are Applied → Screening → Interview → Offer → Hired. Rejected and Withdrawn are terminal. Hired is set only by the accepted-offer hire action.

Scheduling an interview from Applied or Screening moves the application to Interview. Creating an offer from Interview moves the application to Offer.

Hire requires an accepted offer, a unique work email, and an unused candidate/offer employee link. The temporary password is shown once on the hire form. Offer email is not sent.

Onboarding starts from the default template. Employee and manager owners are assigned. HR can complete any task.

Probation lists active or on-leave employees without a confirmation date. HR approval of Confirm writes `confirmationDate` and a confirmation history row. Extend updates `probationEndDate`. A Terminate recommendation does not change employment status; HR starts an exit separately.

Resignation starts at Pending manager. HR termination starts at Pending HR. HR approval starts the default clearance items. Exit completion requires every clearance item Cleared or Waived and a recorded exit interview, then sets Resigned or Terminated through the existing status path.

## 5. Permissions

New keys:

- `hiring.read`
- `hiring.manage`
- `hiring.interview`
- `onboarding.read_self`
- `onboarding.manage`
- `lifecycle.read_self`
- `lifecycle.approve`
- `lifecycle.manage`

Role mapping in the catalog:

- Super Admin, Admin, HR: all new keys
- Manager: `hiring.read`, `hiring.interview`, `onboarding.read_self`, `lifecycle.read_self`, `lifecycle.approve`
- Team Lead: `hiring.interview`, `onboarding.read_self`, `lifecycle.read_self`
- Employee: `onboarding.read_self`, `lifecycle.read_self`
- Viewer: none of the new keys

Authorization remains server-side. Navigation hiding is not treated as access control.

## 6. UI

Self-service:

- Employees can open My onboarding, complete employee-owned tasks, submit a resignation, and follow their own exit
- Employees cannot open hiring administration, onboarding administration, or another employee’s exit

Manager:

- Can view hiring records, interview assigned or visible candidates, submit probation reviews, and review team exits
- Cannot create requisitions, hire, administer onboarding, start a termination, or complete clearance

HR and administrators:

- Create and approve requisitions, open postings, manage candidates, schedule interviews, create offers, and hire
- Administer onboarding, approve probation, start terminations, complete clearance, and record the exit interview

Empty, loading, validation, and access-denied states follow the existing page patterns. Dates use the organization date format. Interview times use the organization timezone.

## 7. Tests and verification

Automated:

- `npm run typecheck` — passed
- `npm run lint` — passed
- `npm test` — 19 files, 131 tests, passed
- `npm run build` — passed, including hiring, onboarding, probation, exit routes, and `/api/hiring-files/[kind]/[id]`

`src/tests/hiring.test.ts` covers pipeline transitions, probation month math, HR/IT labels, and hiring navigation by role.

Browser workflows verified on localhost:

- Super Admin: created and approved a Software Engineer requisition; opened a posting; added candidate Aarav Mehta; scheduled a video interview; recorded feedback; created and accepted an offer; hired with a unique work email; confirmed one employee record and a started onboarding case; marked the first onboarding task done; submitted and approved a Confirm probation review; started a termination; confirmed complete-exit was blocked until clearance and the exit interview; cleared or waived every clearance item; recorded the exit interview; completed the exit; confirmed Terminated status and inactive login
- Employee: My onboarding empty state; My exit resignation form; hiring, onboarding administration, exit administration, and another employee’s exit denied
- Manager: interviews, candidates, requisitions, probation, and exits visible; onboarding administration denied; requisition create and termination start hidden
- Mobile viewport: candidates table remains usable with horizontal scroll

Not claimed as browser-tested in this closeout:

- Resume or offer-letter upload and download
- Duplicate hire submitted against the server after the hire form is hidden
- Resignation path from My exit through manager then HR review
- Team Lead interview-only access
- HR role pass separate from Super Admin
- Production deployment

## 8. Outstanding issues and limitations

- Offer email delivery is not enabled; the offers page states that
- Temporary hire passwords are shown once and are not emailed
- Document storage remains local private filesystem storage
- Forgot-password remains a stub
- A Terminate probation recommendation does not start an exit automatically
- Onboarding completion requires every task Done or Skipped; the verification hire still has remaining pending tasks
- Cursor’s `data-cursor-ref` hydration overlay on the app shell is an inspector artifact, not an application regression
- Earlier product decisions remain open: sprint capacity parent+child counting, cookie-cache duration, overdue KPI destination, attendance percent, employees-on-leave KPI, HR project visibility, Team Lead leave reminders, seeded approved-leave side effects

## 9. Technical debt

- Requisition and posting administration uses create and status updates rather than full edit forms
- Interview scheduling is HR-managed; interviewers submit feedback
- Clearance is updated by HR rather than by each owner role
- Candidate pipeline history is stored as application events and is not yet a dedicated timeline page

Phase 4 payroll and finance is documented in `docs/PHASE4_PAYROLL.md`.
