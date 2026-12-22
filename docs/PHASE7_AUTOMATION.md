# Phase 7 — Automation and analytics

Date: 22 Dec 2026  
Status: complete for the Phase 7 scope defined in `docs/PHASE0_AUDIT.md` and `docs/IMPLEMENTATION_CHECKLIST.md`.  
Later phases are not started.

This phase adds a workflow builder with a validated action registry, generic workflow approvals, notification preferences, executive HR analytics, a report builder, scheduled reports, search expansion, a guarded assistant, an integration center, and CSV import preview. It reuses existing employees, leave, attendance, hiring, payroll, talent, helpdesk, documents, notifications, audit logs, and global search. Leave and attendance keep their current approval services. User-supplied code is never executed.

## 1. Features implemented and reused

Reused without replacing:

- Employee, leave, attendance, hiring, payroll, talent, helpdesk, and document records
- Existing leave and attendance approval services
- Existing RBAC roles, server-side permission checks, and audit logging
- Organization date formatting, grouped tables, and existing form patterns
- In-app notifications, global search, and private filesystem storage
- The reminders cron route at `/api/jobs/reminders`

Implemented in this phase:

- Workflows with draft, active, and inactive states, versioned JSON definitions, conditions, registered actions, optional approval levels, and delay hours
- Validated action registry: send notification, create reminder, assign approver, send email, trigger webhook
- Dry-run, live execution, execution history, retry of failed runs, idempotency keys, and failure recording
- Generic multi-level approval requests created by workflows
- Notification preferences by category for in-app, email, and push, with unconfigured channel banners
- Executive dashboard metrics from stored HR records, with payroll cost limited to financial access and gender groups hidden until each group has at least 3 people
- Saved report definitions with source, fields, filters, sort, CSV, SpreadsheetML Excel, and PDF export
- Daily, weekly, and monthly scheduled reports run by the reminders job
- Global search expansion for leave requests, attendance records, and job openings, plus recent searches and keyboard navigation
- Guarded assistant that answers from authorized local records, labels generated text, and refuses autonomous salary, leave, hiring, or termination decisions
- Integration adapters marked not configured until credentials exist, plus webhook endpoints with hashed secrets
- Department CSV import with preview, validation, duplicate detection, and commit of valid rows

Deferred by design:

- Replacing leave or attendance approval services
- Executing arbitrary user code
- Live email, Slack, calendar, biometric, storage, or e-signature sync without provider credentials
- Sending employee data to an external AI provider

## 2. Routes

New:

- `/automation/workflows` and `/automation/workflows/[id]`
- `/automation/approvals`
- `/automation/imports`
- `/analytics`
- `/analytics/builder`
- `/analytics/scheduled`
- `/assistant`
- `/integrations`
- `/notifications/preferences`
- `/api/analytics/reports/[id]/export`

Existing employee, attendance, leave, hiring, payroll, talent, experience, project, issue, report, settings, and notification routes remain. `/api/jobs/reminders` now also runs delayed workflow runs, date-based workflow triggers, and due scheduled reports.

## 3. Database

Migration: `drizzle/0017_phase7_automation.sql`

New tables:

- `workflows`
- `workflow_versions`
- `workflow_runs`
- `workflow_run_steps`
- `approval_requests`
- `approval_steps`
- `notification_preferences`
- `saved_reports`
- `scheduled_reports`
- `report_runs`
- `assistant_threads`
- `assistant_messages`
- `assistant_action_logs`
- `integration_connections`
- `integration_sync_logs`
- `webhook_endpoints`
- `import_jobs`
- `search_history`

The migration also inserts the new permission keys and maps them to roles. Seed data upserts default integration adapters as `NOT_CONFIGURED`.

Schema now contains 152 tables. Existing employee, leave, attendance, hiring, payroll, talent, experience, project, and issue tables were not replaced.

Workflow runs store a unique idempotency key and a JSON payload. Notification `entity_id` remains a UUID; workflow notifications pass a UUID or null. Webhook secrets are stored hashed and shown once at creation. Report run files are stored under private report-run storage.

## 4. Services, actions, and storage

- `src/lib/automation-constants.ts` — triggers, registered actions, report sources, privacy minimum, provider status, definition parsing
- `src/lib/validators/automation.ts` — Zod schemas for automation writes
- `src/lib/report-export.ts` — CSV, SpreadsheetML, PDF, filter, and sort helpers
- `src/lib/notification-links.ts` — notification destinations and categories
- `src/db/queries/automation.ts` — lists, executive metrics, report rows, and search helpers
- `src/services/automation/engine.ts` — dispatch, execute, retry, and approval decisions
- `src/services/automation/reports.ts` — saved and scheduled report runs
- `src/services/automation/assistant.ts` — authorized local retrieval
- `src/services/automation/jobs.ts` — delayed runs, birthday, anniversary, document expiry, and scheduled reports
- `src/actions/automation/workflows.ts` and `operations.ts`

Domain events currently dispatch `employee.created`, `leave.submitted`, `leave.approved`, and `ticket.created`. Date jobs dispatch birthday, anniversary, and document-expiry triggers. Unregistered actions are dropped when a definition is parsed. Email actions skip when SMTP is not configured. Webhook actions skip when no endpoint exists. Assistant answers stay on local records even if an API key is present; this phase does not send employee data to an external provider.

Report export applies the requester’s employee visibility. Scheduled report jobs currently run with organization-wide rows because they have no interactive requester.

## 5. Permissions

New keys:

- `workflows.manage`
- `workflows.run`
- `approvals.read_self`
- `approvals.act`
- `analytics.read`
- `reports.manage`
- `reports.schedule`
- `assistant.use`
- `integrations.manage`
- `imports.manage`

Role mapping in the catalog:

- Super Admin, Admin, HR: all new keys
- Manager, Team Lead: `approvals.read_self`, `approvals.act`, `analytics.read`, `assistant.use`
- Employee: `approvals.read_self`, `assistant.use`
- Viewer: `analytics.read`

Employees cannot open workflows, integrations, imports, the report builder, or scheduled reports. Managers can open executive analytics and the assistant. Payroll cost on the executive dashboard requires both `payroll.read` and `employees.view_financial`. Authorization remains server-side. Navigation hiding is not treated as access control. The Automation group parent is `/assistant` so employees land on a page they can open.

## 6. UI

Self-service:

- Employees open workflow approvals assigned to them, use the assistant, save notification preferences, and search their own leave and attendance
- Employees cannot create workflows, manage integrations, import departments, or open executive analytics

HR and administrators:

- Create, activate, deactivate, dry-run, and retry workflows
- Decide generic workflow approvals
- Open executive analytics, save reports, export CSV/Excel/PDF, and schedule reports
- Check integration status, create webhook endpoints, and preview department imports
- Use the assistant against records they are already allowed to open

Empty, loading, validation, and access-denied states follow the existing page patterns. Dates use the organization date format. Analytics and Automation navigation groups keep existing report routes. The UI stays black and white.

## 7. Tests and verification

Automated:

- `npm run typecheck` — passed
- `npm run lint` — passed
- `npm test` — 23 files, 149 tests, passed
- `npm run build` — passed, including automation, analytics, assistant, and integration routes (124 pages)

`src/tests/automation.test.ts` covers the action registry, condition matching, unconfigured assistant and email status, CSV/Excel/PDF export, schedule cadence, role navigation, and notification destinations. Navigation tests confirm Super Admin sees Automation and employees see the assistant without workflow administration.

Browser workflows verified on localhost:

- HR: created and activated workflow Leave submitted notice with trigger `leave.submitted` and action `notify.send`; dry-run and live test succeeded after notification entity ids were limited to UUIDs; retry of a failed run succeeded; generic approval was approved from the approvals page; executive dashboard showed 9 employees and payroll ₹56,850.00 with gender hidden by the privacy threshold; saved report Headcount extract exported CSV; scheduled a weekly report; assistant answered from local leave records and labeled the reply Generated; notification preferences and unconfigured email/push banners were visible; integrations listed adapters as not configured; search for Priya returned employee, leave, and attendance hits after attendance dates were compared as text; recent searches listed Pri; department CSV preview marked a new department valid and Engineering as a duplicate; webhook Phase 7 leave webhook was saved
- Employee: Automation navigation showed Approvals and Assistant only; workflows, integrations, imports, executive analytics, report builder, and scheduled reports returned access denied; assistant answered Priya’s own leave and refused another employee’s compensation; search for Rahul returned no records; search for Priya returned only her leave and attendance; leave notification preferences saved
- Approvals page states that leave and attendance approvals stay on their own pages

Not claimed as browser-tested in this closeout:

- Manager executive dashboard
- Import commit of valid department rows
- Live webhook delivery to an external listener
- Scheduled report file download after the cron job
- Excel and PDF export clicks
- Mobile viewport pass
- Production deployment

## 8. Outstanding issues and limitations

- Leave and attendance approvals remain on their domain pages
- Workflow approval assignment currently creates the first approval step; later levels are not opened automatically
- Workflow actions currently run after creating an approval request rather than waiting for the decision
- Birthday and anniversary jobs fire on the matching month and day
- Document expiry jobs fire on the expiry date
- Attendance correction, resignation, probation, training overdue, and review-start triggers are registered or planned, and only the wired domain events listed above dispatch automatically
- Email and push delivery stay disabled until a real provider is configured
- Integration sync records a not-configured or skipped result; it does not invent a successful provider sync
- The assistant uses local authorized retrieval and does not call an external model
- Scheduled reports currently export organization-wide rows
- Import currently supports department CSV files
- Gender distribution stays hidden until every group has at least 3 people
- Forgot-password remains a stub
- Offer email remains disabled
- Approved overtime remains unpaid
- Cursor’s `data-cursor-ref` hydration overlay on the app shell is an inspector artifact, not an application regression
- Earlier product decisions remain open: sprint capacity parent+child counting, cookie-cache duration, overdue KPI destination, attendance percent, employees-on-leave KPI, HR project visibility, Team Lead leave reminders, seeded approved-leave side effects

## 9. Technical debt

- Workflow definitions are edited as structured create fields rather than a drag-and-drop canvas
- Report builder filters currently use one field and value
- Notification history is filterable by read status; category grouping is stored in preferences rather than as separate inbox tabs
- Import commit writes departments directly and records an audit event on the import job
- Webhook secrets are hashed at rest; outbound signatures currently send the stored hash

Phase 8 enterprise readiness is complete in `docs/PHASE8_READINESS.md`.
