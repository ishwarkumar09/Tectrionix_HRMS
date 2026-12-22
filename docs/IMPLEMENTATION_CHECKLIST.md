# Enterprise HRMS implementation checklist

Central tracker. A module is complete only when list, detail, create, edit, archive where appropriate, search, filters, sorting, pagination, validation, server-side permissions, workflow where needed, history, notifications where needed, empty/loading/error states, responsive layout, persistence, tests, browser verification, and documentation are done.

Legend: `[ ]` not started · `[~]` partial existing · `[x]` complete for the current phase · `[-]` deferred

## Phase 0 — Discovery

- [x] Audit routes, schema, auth, permissions, HR workflows, and project functionality
- [x] Feature inventory with required statuses
- [x] Map features to routes, tables, services, permissions, and tests
- [x] Identify reusable architecture, dependencies, and risks
- [x] Implementation roadmap

## Phase 1 — Core HR foundations

- [x] Employee directory, create, edit, profile
- [x] Expanded personal, employment, and professional profile
- [x] Field-level restrictions for sensitive employee data
- [x] Employment lifecycle history with effective dates
- [x] Employee documents and secure download
- [x] Departments, designations, org chart
- [x] Organization structure foundations (entities, locations, grades, cost centers)
- [x] Employee self-service profile
- [x] Employee self-service home
- [x] Manager self-service workspace
- [x] RBAC roles and permission keys
- [x] Phase 1 permission and scope expansion
- [x] Global search for employees, projects, issues
- [x] Global search expansion for Phase 1 records
- [x] Navigation regrouping without dropping existing routes
- [x] Phase 1 tests and browser verification

## Phase 2 — Workforce operations

- [x] Attendance check-in/out, breaks, corrections, policies, reports
- [x] Advanced attendance policies, overtime, regularization attachments
- [x] Shift and roster management
- [x] Leave types, policies, balances, approvals, calendar, holidays
- [x] Advanced leave policies, attachments, multi-level approval
- [x] Issue time tracking
- [x] Timesheet submit and approve
- [x] Phase 2 tests and browser verification

## Phase 3 — Hiring and lifecycle

- [ ] Job requisitions, postings, candidates, pipeline
- [ ] Interviews and offers
- [ ] Onboarding checklists and task owners
- [ ] Probation tracking
- [ ] Resignation, termination, clearance, exit interview
- [ ] Hire-to-employee-to-onboarding integration without duplicate employees
- [ ] Phase 3 tests and browser verification

## Phase 4 — Payroll and finance

- [ ] Compensation structures and history
- [ ] Benefits administration
- [ ] Payroll periods, preview, approval, lock, reversal
- [ ] Payslips
- [ ] Statutory configuration with versioned rules
- [ ] Expenses and travel
- [ ] Payroll reports
- [ ] Phase 4 tests and browser verification

## Phase 5 — Talent management

- [ ] Performance cycles and reviews
- [ ] Goals and OKRs
- [ ] Learning management
- [ ] Skills, career development, succession
- [ ] Phase 5 tests and browser verification

## Phase 6 — Employee experience

- [ ] Surveys, recognition, announcements
- [ ] HR helpdesk and knowledge base
- [ ] Document management and generation
- [ ] Phase 6 tests and browser verification

## Phase 7 — Automation and analytics

- [ ] Workflow builder and validated action registry
- [ ] Notification expansion
- [ ] Executive analytics and report builder
- [ ] Scheduled reports
- [ ] Guarded AI assistant
- [ ] Integration center
- [ ] Phase 7 tests and browser verification

## Phase 8 — Enterprise readiness

- [ ] Security and privacy audit
- [ ] Performance, accessibility, browser, and mobile testing
- [ ] Database integrity, backup, monitoring
- [ ] Production build and documentation

## Preserve throughout

- [x] Issue hierarchy and parent-child sprint inheritance
- [x] Project membership restrictions
- [x] Leave ledger, balance calculation, locking, idempotency
- [x] Attendance records and correction approvals
- [x] Server-side authorization
- [x] Attendance time kept separate from task time
