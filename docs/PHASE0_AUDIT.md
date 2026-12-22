# Phase 0 — Discovery and architecture

Audit date: 22 Dec 2026  
Scope: existing Tectrionix HRMS repository compared with the enterprise HRMS master request.  
This document is the Phase 0 deliverable. Implementation of later phases starts only after this audit and roadmap.

## 1. Current application

The repository is a working single-organization HRMS plus agile work management system.

Stack in use, and required to stay:

- Next.js 16.5.3 App Router
- React 19.3.1
- TypeScript 5
- PostgreSQL
- Drizzle ORM 0.45
- Better Auth 1.7
- Zod 4
- Tailwind CSS 4
- Vitest 5
- Drizzle Kit
- Lucide React

Existing product areas that must keep working:

- Authentication and account status gating
- Employee management, departments, designations, reporting hierarchy
- Roles and permissions
- Attendance check-in/check-out, breaks, corrections, policies
- Leave types, policies, balances, ledger, approvals, holidays
- Projects, membership, issues, unlimited parent-child hierarchy, boards, backlogs, sprints
- Time tracking on issues
- In-app notifications
- Reports and CSV export
- Organization settings

Business rules that must be preserved unless a later documented requirement changes them:

- Attendance duration and task time are separate. Check-out is blocked while a task timer is running.
- Leave balance changes use an immutable ledger with USAGE and REVERSAL idempotency.
- Child issues inherit the parent sprint. Issue hierarchy is unlimited.
- Project membership restricts issue visibility and work.
- Employment status `ACTIVE` and `ON_LEAVE` allow login. Other statuses do not.
- Work dates use the organization timezone.
- Approvals are scoped to the requester’s manager or authorized HR/admin roles.

## 2. Repository inventory

### Routes

Authenticated pages (30):

- `/` overview
- `/people/profile`
- `/people/employees`, `/people/employees/new`, `/people/employees/[id]`, `/people/employees/[id]/edit`
- `/people/departments`, `/people/designations`, `/people/org-chart`
- `/attendance/my-attendance`, `/attendance/team`, `/attendance/reports`, `/attendance/corrections`, `/attendance/policies`
- `/leave/my-requests`, `/leave/team-requests`, `/leave/calendar`, `/leave/policies`
- `/time-tracking`
- `/my-work`
- `/projects`, `/projects/[id]`, `/projects/[id]/board`, `/projects/[id]/backlog`, `/projects/[id]/standup`
- `/reports`
- `/notifications`
- `/settings`

Public pages:

- `/login`
- `/forgot-password` — stub. Password reset email is not enabled.

API routes:

- `/api/auth/[...all]`
- `/api/attendance/export`
- `/api/reports/export`
- `/api/time-tracking/export`
- `/api/jobs/reminders`

There are no recruitment, onboarding, payroll, performance, helpdesk, document, or offboarding routes.

### Database

35 tables across 10 schema modules and migrations `0000`–`0009`:

| Module | Tables |
|---|---|
| Auth | `user`, `session`, `account`, `verification` |
| RBAC | `role_definitions`, `permissions`, `role_permissions`, `user_roles` |
| Organization | `organization_settings` |
| Audit | `audit_logs` |
| HRMS | `departments`, `designations`, `employees` |
| Attendance | `attendance_policies`, `employee_attendance_policies`, `attendance_records`, `attendance_sessions`, `attendance_breaks`, `attendance_correction_requests` |
| Leave | `leave_types`, `leave_policies`, `employee_leave_balances`, `leave_requests`, `holidays`, `leave_balance_transactions`, `notifications` |
| Projects | `projects`, `project_members`, `workflow_statuses`, `sprints`, `issues`, `sprint_issue_history`, `issue_comments`, `activity_logs` |
| Time | `time_entries` |

Employee master currently stores: user link, employee code, names, work email, phone, department, designation, manager, joining date, employment type, employment status, work location, avatar URL.

Employment statuses: `ACTIVE`, `ON_LEAVE`, `INACTIVE`, `TERMINATED`.  
Employment types: `FULL_TIME`, `PART_TIME`, `CONTRACT`, `INTERN`.  
Work location is a coarse enum, not an office or branch record.

There is no employment history table. Updates overwrite current department, designation, manager, and status.

### Backend

Server actions cover auth session, employees, departments, designations, roles, attendance, leave, projects, issues, boards, sprints, time tracking, notifications, organization settings, and global search.

Domain services:

- `src/services/leave/balances.ts`
- `src/services/attendance/recompute.ts`
- `src/services/issues/hierarchy.ts`
- `src/services/notifications/events.ts`
- `src/services/notifications/reminders.ts`

Queries live under `src/db/queries/`. Shared UI lives under `src/components/ui/`, including DataTable, drawers, dialogs, filter bars, KPI cards, and charts.

### Auth and permissions

Better Auth email/password. Signup is disabled. `getCurrentUser()` returns null when the account is not `ACTIVE`.

Roles: `SUPER_ADMIN`, `ADMIN`, `HR`, `MANAGER`, `TEAM_LEAD`, `EMPLOYEE`, `VIEWER`.  
`SUPER_ADMIN` and `ADMIN` currently receive the same 33 permission keys.

Permission dimensions today are module/action keys plus query-time scopes (`read_self`, `read_team`, `read_all`). There is no field-level ACL, no legal-entity scope, and no Recruiter, Payroll Admin, Finance, or Auditor role.

Authorization is enforced in page access helpers, server actions, and scoped queries. Client navigation hiding is not treated as security.

### Tests

16 Vitest files covering attendance, leave, HRMS, organization, permissions, navigation, projects, sprints, boards, issue hierarchy, time tracking, reports, formatting, concurrency, and journeys.

No tests exist for payroll, recruitment, onboarding, documents, workflows, or field-level ACL because those modules are absent.

## 3. Feature inventory

Statuses used:

- Already implemented and verified
- Partially implemented
- Missing
- Requires redesign
- Requires integration
- Requires business decision

The interactive matrix, including route, table, permission, and test mapping, is in the Phase 0 canvas. Summary by product area:

| Area | Current state |
|---|---|
| A. HR Dashboard | Partial. Overview uses live scoped data. No executive hiring, payroll, or attrition dashboard. |
| B. Core HR | Partial. Directory, create/edit, profile tabs, and status changes exist. Profile fields, documents, history, import, and duplicate detection are missing. |
| C. Organization | Partial. Departments, designations, and manager org chart exist. Legal entities, branches, grades, cost centers, teams, and sub-departments are missing. |
| D. Recruitment | Missing. |
| E. Onboarding | Missing. |
| F. Attendance | Partial to verified for current web attendance. Shifts, overtime, geofence, IP, and device adapters are missing. |
| G. Shifts | Missing. Attendance policies have start/end times, not a roster module. |
| H. Leave | Partial. Core apply/approve/ledger/calendar works. Carry-forward is stored, not executed. Advanced policies and attachments are missing. |
| I. Payroll | Missing. `PROJECT_SPEC.md` previously listed payroll as out of scope. |
| J. Compensation and benefits | Missing. |
| K. Employee self-service | Partial. Profile, attendance, leave, work, and notifications exist. |
| L. Manager self-service | Partial. Team attendance and leave approvals exist as separate pages. No dedicated manager workspace. |
| M. Performance | Missing. |
| N. Goals and OKRs | Missing. |
| O. Learning | Missing. |
| P. Engagement | Missing. |
| Q. HR helpdesk | Missing. Project issues must not be reused as HR tickets. |
| R. Documents | Missing. No storage layer. |
| S. Offboarding | Missing, except `TERMINATED` status. |
| T. Travel and expenses | Missing. |
| U. Timesheets | Partial. Issue time entries exist. Weekly submit/approve does not. |
| V. Workforce planning | Missing. |
| W. Workflow builder | Missing. Leave and attendance approvals are hardcoded. |
| X. Analytics | Partial. 11 fixed reports with CSV. No report builder. |
| Y. Administration | Partial. Settings cover name, timezone, date format, and week start. |
| Z. AI assistant | Missing. |

### Already implemented and verified

- Department and designation administration
- Web attendance check-in/check-out, multiple sessions, breaks
- Attendance correction requests and approvals
- Attendance reports and CSV export
- Leave apply, approve, reject, cancel, with ledger deduction and reversal
- Project, issue, board, backlog, sprint, and time-tracking core
- Unlimited issue hierarchy and parent-to-child sprint inheritance

### Partially implemented

- Overview and employee home dashboards
- Employee directory, create/edit, profile, archive/reactivate
- Employee self-service profile (phone only)
- Organization chart
- Attendance policies
- Timesheets as issue time entries
- Leave types, policies, balances, calendar, holidays
- RBAC, global search, notifications, audit, reports, settings

### Missing

Recruitment, onboarding, offboarding workflows, shifts, overtime, payroll, compensation, benefits, expenses, performance, OKRs, LMS, engagement, helpdesk, documents, workforce planning, workflow builder, AI assistant, field-level ACL, import framework, integration center, employment history, and expanded employee profile data.

### Requires redesign

- Application navigation, to the 11 enterprise groups, without removing work-management routes
- RBAC, to support additional roles, data scopes, and field-level restrictions before sensitive payroll or grievance data exists

### Requires integration

- Email, calendar, e-signature, storage, biometric/RFID/facial devices, payroll providers, accounting systems
- Adapters may be designed now. A provider is operational only after credentials exist and the integration is tested.

### Requires business decision

- Password reset and outbound email
- Document storage provider
- Payroll country/jurisdiction and statutory profile
- Whether gender and similar personal attributes are collected
- Whether Phase 1 remains single-organization or introduces legal entities immediately
- AI provider and data-protection controls
- Open product decisions from the previous quality audit: sprint capacity counting parent and child points; cookie-cache duration; seeded approved leave that did not deduct balance or create `ON_LEAVE`

## 4. Reusable architecture

Keep and extend:

- App Router pages with `requirePageAccess` and Suspense loading states
- Server actions with Zod validation and `hasPermission` checks
- Drizzle schema modules and SQL migrations
- Query helpers that apply viewer scope
- `InteractiveDataTable` / `DataTable`, `FilterBar`, drawers, dialogs, empty/error/loading states
- Organization date/time formatting in `src/lib/format.ts`
- Notification insert with `dedupeKey`
- Audit log writes on mutations
- Leave ledger and attendance recompute as the model for later financial or balance-sensitive modules

Do not create:

- A second employees table
- A second leave balance store
- A second task/issue system for HR tickets or onboarding
- A second time-entry table disconnected from issues
- Mock dashboard metrics

## 5. Target architecture decisions

1. **Single database, modular schema.** Add new Drizzle schema files per domain. Do not split into extra databases.
2. **Extend `employees`; do not replace it.** New personal, employment, and professional fields can live on related tables keyed by `employee_id`. Current columns remain the source of truth for existing screens until those screens are updated.
3. **Employment history is append-only.** Current employee fields stay the present snapshot. Promotions, transfers, manager changes, and status changes write history rows with effective dates.
4. **Organization structure grows beside current departments and designations.** Phase 1 can add legal entities, locations, grades, and cost centers as optional foreign keys so existing records remain valid.
5. **Documents use private storage.** No public URLs. Access goes through authorized download handlers or signed URLs.
6. **Money uses `numeric`, never floating point.** Payroll waits for field-level ACL.
7. **Approvals stay domain-specific until Phase 7.** Leave and attendance keep their current approval services. The workflow builder later calls a validated action registry. User-supplied code is never executed.
8. **Cross-module effects are explicit.** Hire creates or links an employee, then onboarding. Resignation starts offboarding. Approved leave continues to update balances and attendance through the existing transactional path. Modules do not silently overwrite records owned by another module.
9. **Search and reports always apply the requester’s scope.**
10. **Navigation is permission-filtered.** Existing project routes remain under Work Management.

## 6. Dependencies and risks

| Risk | Why it matters | Mitigation |
|---|---|---|
| Scope explosion | The master request covers a full enterprise suite | Strict phase gates; no module marked complete without backend, permissions, and tests |
| Duplicate models | Easy to add parallel employee, ticket, or time tables | Schema review against this audit before each migration |
| Sensitive data | Salary, bank, tax, documents, grievances | Field-level ACL before those fields ship |
| Leave/attendance regressions | Existing ledger and recompute are production-like | Extend, do not rewrite; keep current tests green |
| Issue hierarchy regressions | Unlimited parent-child and sprint inheritance | Do not reuse issues for HR workflows |
| Missing email/storage | Password reset, documents, offers, payslips | Adapter + documented status; no fake “sent” or “uploaded” success |
| Statutory payroll | Incorrect tax logic is a legal risk | Configurable versioned rules; no hardcoded rates |
| AI leakage | HR data is sensitive | Same permissions as the app; no autonomous employment decisions |
| Next.js 16 cacheComponents | Auth pages already needed `instant = false` | Follow installed Next.js docs for any new dynamic page |

## 7. Implementation roadmap

### Phase 0 — Discovery and architecture

Complete. This audit, the feature matrix, and the checklist are the deliverables.

### Phase 1 — Core HR foundations

- Expand employee management and profile tabs
- Organization structure foundations
- Employment history
- Employee documents behind a storage adapter
- Employee and manager self-service homes
- RBAC expansion needed for Phase 1
- Global search expansion for current records
- Employee lifecycle events
- Navigation regrouping that preserves existing routes

Validate with typecheck, lint, tests, build, and browser flows before Phase 2.

### Phase 2 — Workforce operations

Attendance policy expansion, shifts and rosters, leave policy expansion, holidays, overtime, timesheet submit/approve, work-management integration. Preserve leave ledger and attendance/task-time separation.

### Phase 3 — Hiring and employee lifecycle

Recruitment, interviews, offers, onboarding, probation, offboarding, exit interviews. Hiring must reuse the employee create path.

### Phase 4 — Payroll and finance

Compensation, benefits, payroll, payslips, expenses, travel, statutory configuration, payroll reporting. Requires Phase 1 field-level ACL.

### Phase 5 — Talent management

Performance, 360 feedback, goals, OKRs, learning, skills, career development, succession. Performance is not derived from attendance or tracked hours.

### Phase 6 — Employee experience

Engagement, surveys, recognition, announcements, helpdesk, knowledge base, document automation.

### Phase 7 — Enterprise automation and analytics

Workflow builder, approval engine, notification expansion, HR analytics, report builder, scheduled reports, search expansion, guarded AI assistant, integration center.

### Phase 8 — Final enterprise readiness

Security, privacy, performance, accessibility, browser and mobile testing, database integrity, backup/recovery, monitoring, production build, documentation.

## 8. Phase 1 recommended first slice

1. Add employment history and write a history row on employee create and on department, designation, manager, location, type, and status changes.
2. Expand employee profile data and tabs without dropping current tabs.
3. Add optional organization structure tables and filters.
4. Introduce a document storage adapter and employee document records. If no storage provider is configured, the UI must say so and refuse fake uploads.
5. Add field-level permission keys before any financial fields are shown.
6. Expand employee and manager home dashboards with real scoped data.
7. Expand global search within current authorized records.
8. Reorganize navigation into the requested groups, keeping every current route reachable.
9. Add tests for authorization, lifecycle history, and sensitive-field denial.

## 9. What Phase 0 did not change

No application code, schema, or migrations were modified in Phase 0. Existing uncommitted UI and auth fixes from earlier work remain in the working tree.
