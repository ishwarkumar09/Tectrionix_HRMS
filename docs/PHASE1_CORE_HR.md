# Phase 1 — Core HR foundations

Date: 22 Dec 2026  
Status: complete for the Phase 1 scope defined in `docs/PHASE0_AUDIT.md` and `docs/IMPLEMENTATION_CHECKLIST.md`.  
Later phases are not started.

This phase extends the existing employee, department, designation, RBAC, and navigation model. It does not replace attendance, leave, projects, issue hierarchy, or time tracking.

## 1. Features implemented and reused

Reused without replacing:

- Employee directory, create, edit, detail, status changes
- Departments, designations, organization chart
- Existing RBAC roles and permission checks
- Employee self-service profile redirect
- Attendance, leave, projects, issues, and time tracking pages
- Global search, audit logging, organization date/timezone formatting
- Black-and-white UI, grouped tables, and existing form patterns

Implemented in this phase:

- Expanded employee record: secondary manager, confirmation date, probation end date, legal entity, office, business unit, cost center, job grade, job level
- `RESIGNED` employment status, including login block for inactive statuses
- Personal, professional, and financial profiles
- Field-level access for sensitive and financial data, with account number and PAN masking
- Append-only employment history with effective dates
- Private employee documents with authenticated download
- Profile correction requests and HR review
- Organization structure: legal entities, offices, business units, cost centers, job grades, job levels, teams
- Parent department on departments
- Employee list filters for type, office, and joining range
- CSV export gated by `employees.export`
- Duplicate work-email check on employee create/update
- Employee self-service home and manager team workspace
- Navigation regrouped into Overview, People, Time and Attendance, Leave, Work Management, Analytics, Notifications, Administration
- Global search expanded to departments and designations

Deferred by design:

- Salary structures and payroll (Phase 4)
- Hiring, onboarding, and full exit workflows (Phase 3)
- Multi-organization tenancy
- Public document URLs
- Placeholder Hiring, Payroll, or Performance pages

## 2. Routes

New:

- `/team` — manager workspace
- `/people/organization` — organization structure
- `/people/corrections` — HR correction queue
- `/api/documents/[id]` — authenticated private download
- `/api/employees/export` — CSV export

Modified:

- `/` — employee and manager home content
- `/people/employees` — extra filters and export
- `/people/employees/new` and `/people/employees/[id]/edit` — organization and lifecycle fields
- `/people/employees/[id]` — personal, employment, professional, financial, documents, and history tabs
- `/people/profile` — still redirects to the signed-in employee record
- `/people/departments` — parent department

Existing attendance, leave, project, issue, report, settings, and notification routes remain.

## 3. Database

Migration: `drizzle/0010_phase1_core_hr.sql`

New tables:

- `legal_entities`
- `offices`
- `business_units`
- `cost_centers`
- `job_grades`
- `job_levels`
- `org_teams`
- `employee_personal_profiles`
- `employee_professional_profiles`
- `employee_financial_profiles`
- `employment_history`
- `employee_documents`
- `profile_correction_requests`

Extended:

- `departments.parent_department_id`
- `employees` organization, secondary manager, confirmation, and probation fields

The migration also backfills joining history for existing employees and inserts the new permission keys.

Schema now contains 48 tables. Existing leave ledger, attendance, project, and issue tables were not replaced.

## 4. Services, actions, and storage

- `src/services/employees/lifecycle.ts` — pure lifecycle event detection
- `src/services/employees/history.ts` — append-only history writes using organization work date and readable labels
- `src/lib/employee-field-access.ts` — sensitive, financial, and document ACL plus masking
- `src/lib/document-storage.ts` — private filesystem storage under `storage/private/employee-documents`
- `src/actions/employees/profile.ts` — personal, professional, financial, and correction workflows
- `src/actions/employees/documents.ts` — upload and archive
- `src/actions/organization/structure.ts` — create and activate organization records
- `src/db/queries/employee-profile.ts` and `src/db/queries/org-structure.ts`

Documents accept PDF, JPEG, PNG, and WebP up to 10 MB. `/storage` is gitignored. Download requires a signed-in user and document ACL.

## 5. Permissions

New keys:

- `employees.export`
- `employees.view_sensitive`
- `employees.view_financial`
- `documents.read_self`
- `documents.manage`
- `organization.manage`

Role mapping:

- Super Admin, Admin, HR: all new keys
- Manager, Team Lead, Employee: `employees.view_sensitive`, `documents.read_self`
- Viewer: `documents.read_self`

Financial self-access is allowed for the employee. Managers cannot see another employee’s financial fields. Document managers can read documents only when they can already view the employee record.

Authorization remains server-side. Navigation hiding is not treated as access control.

## 6. UI

Employee detail tabs: Overview, Personal, Employment, Professional, Financial, Documents, History, Attendance, Leave, Projects & Issues, Time Entries, Activity.

Self-service:

- Employees can edit allowed personal fields and request corrections for restricted identity fields
- Employees can view their own masked financial data and upload/download their own documents
- Managers see reportees on Overview and `/team`

HR and administrators can review corrections, manage documents, export the directory, and maintain organization structure.

Empty, loading, validation, and access-denied states follow the existing page patterns. Dates use the organization date format.

## 7. Tests and verification

Automated:

- `npm run typecheck` — passed
- `npm run lint` — passed
- `npm test` — 17 files, 118 tests, passed
- `npm run build` — passed, including `/people/organization`, `/people/corrections`, `/team`, `/api/documents/[id]`, and `/api/employees/export`

`src/tests/core-hr.test.ts` covers field ACL, masking, lifecycle detection, resigned login gating, and profile validation. Navigation and journey tests were updated for grouped navigation.

Browser workflows verified on localhost:

- Super Admin: grouped navigation, directory filters, CSV export, organization structure, employee tabs, personal/financial save, document upload and authenticated PDF download, history labels, department parent, global search, existing project list and board
- Demo Manager: scoped directory, no export or create, team workspace, personal visible, financial and documents restricted, organization structure denied
- Priya Shah: self profile, own financial and documents, correction request, directory/team/other-employee denial
- Demo HR: correction queue with human field labels, reject left phone unchanged, professional save, financial masking, organization structure including a new cost center, directory export and create, leave, attendance, and organization chart

Not claimed as browser-tested in this closeout:

- Approving a correction and writing the requested value
- Signing in as a resigned employee
- Creating job grades, job levels, and teams
- Mobile viewport pass
- Production deployment

## 8. Outstanding issues and limitations

- Document storage is local private filesystem storage, suitable for this single-server environment and not yet object storage
- Forgot-password remains a stub
- Gender is optional
- The product remains single-organization; legal entities are optional structure, not tenants
- Salary and statutory payroll data are not in this phase
- Job grades, job levels, and teams exist as foundations and were not populated during browser verification
- Cursor’s `data-cursor-ref` hydration overlay on the app shell is an inspector artifact, not an application regression
- Earlier product decisions remain open: sprint capacity parent+child counting, cookie-cache duration, overdue KPI destination, attendance percent, employees-on-leave KPI, HR project visibility, Team Lead leave reminders, seeded approved-leave side effects

## 9. Technical debt

- Organization structure uses create/deactivate lists rather than full edit forms
- Employment history is append-only and does not yet include a dedicated correction/amendment workflow
- Profile correction currently covers a fixed field list
- Document archive is available to managers of documents; restore is not implemented
- CSV export uses the current directory filters and does not include financial or document fields

Phase 2 workforce operations started after this Phase 1 closeout. See `docs/PHASE2_WORKFORCE.md`.
