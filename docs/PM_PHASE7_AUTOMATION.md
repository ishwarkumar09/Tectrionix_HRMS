# Phase 7 — Automation and analytics

Closeout date: 22 Dec 2026

Phase 7 reuses the existing HRMS automation engine, report builder, and saved views. Project workflows use the registered action registry. User-supplied JavaScript and SQL are never executed. Dashboards and reports read live database rows and enforce project membership.

## 1. Features implemented

- Project-scoped workflows with create, activate, deactivate, and dry run
- Registered project triggers: issue created, updated, assigned, status changed, priority changed, comment added, sprint created, started, completed, meeting scheduled
- Registered project actions: assign, change status, change priority, add label, add comment, create subtask, plus existing notify, reminder, approval, webhook, and email actions
- Project actions re-check actor permissions, project membership, and workflow transitions
- Subtask automation uses the existing issue lock, sprint inheritance, and issue-key sequence
- Project dashboard with live overview, sprint, overdue, workload, release, and risk widgets
- Saved personal and shared dashboards
- Saved filters reused from saved views, including shared visibility
- Agile reports for status, priority, type, overdue work, cycle time, aging, and WIP
- Report builder sources for project issues, sprints, and time entries
- Project report rows are empty without a viewer and limited to accessible projects
- Cycle time is documented as created-to-updated elapsed days
- Story points stay separate from logged hours

## 2. Existing features reused

- `dispatchWorkflowTrigger`, workflow runs, idempotency, and dry-run status
- `safeDispatchWorkflowTrigger` so domain writes succeed if a workflow fails
- Existing report builder, CSV/XLS/PDF export, and scheduled report runner
- Saved views and the shared work-view URL filters
- Project membership, issue permissions, and workflow transition checks
- Sprint metrics already shown on project reports
- Notification delivery and dedupe keys

## 3. Routes added

- `/projects/[id]/automation`
- `/projects/[id]/dashboard`
- `/projects/[id]/filters`

## 4. Routes modified

- `/projects/[id]/reports` shows live distributions, overdue work, cycle time, aging, and WIP
- `/analytics/builder` lists Project Issues, Project Sprints, and Project Time Entries
- `/analytics/reports/[id]/export` passes the current viewer into project sources
- Project section navigation includes Dashboard, Filters, and Automation

## 5. Database migrations

- `drizzle/0026_parallel_havok.sql`
- `workflows.project_id` with a project index
- `saved_views.description`
- `project_dashboards` with owner, visibility, and widget JSON

## 6. Services added

- `src/services/automation/project-actions.ts`
- `src/lib/project-analytics.ts`
- `src/db/queries/project-analytics.ts`
- `src/actions/analytics/project-analytics.ts`
- `dispatchProjectWorkflow` in `src/services/automation/engine.ts`

## 7. Shared components added

- `src/components/analytics/project-analytics-forms.tsx`
- Workflow create form accepts a project id, project triggers, and an action value field

## 8. Permission changes

- `manageAutomation` added to the project capability matrix
- Project administrators, managers, and leads can manage project workflows
- Viewers can open automation, dashboards, and filters when they are project members
- Dashboard delete is limited to the owner or a project admin
- Report exports and runs use the requester as the project viewer

## 9. Integration changes

- No new external integrations
- Email actions remain skipped when SMTP is not configured
- Google and Microsoft calendars remain fail-closed from Phase 5

## 10. Tests added

- `src/tests/automation.test.ts` covers registered project actions, project report fields, analytics helpers, and `canManageAutomation`

## 11. Test results

- `npm run typecheck` passed
- `npm run lint` passed
- `npm test` passed: 30 files, 191 tests
- `npm run build` passed: 154 routes, including project automation, dashboard, and filters

## 12. Browser workflows tested

- Reports page showed Sprint 1 scope 25, completed 3, remaining 22, and historical commitment 13
- Dashboard showed 8 total / 7 open / 3 in progress / 1 done / 1 blocked / 2 overdue before CORE-9
- Saved shared dashboard `CORE delivery dashboard`
- Saved shared filter `CORE overdue work`
- Created, activated, and dry-ran `CORE issue created notify`
- Saved report `CORE project issues` and ran it: CSV succeeded with 15 permission-scoped rows
- Created CORE-9 `Phase 7 live automation check`
- Live `issue.created` run succeeded and sent `CORE issue created notify`
- Sprint 1 remained ACTIVE with committedPoints 13; Sprint 2 remained PLANNED

## 13. Known limitations

- Scheduled due-date, overdue, and release-approaching triggers are registered in product intent but not dispatched by a background job
- `work.logged`, `project.created`, and `project.status_changed` are registered but not hooked from domain actions
- Cycle time is an approximation from createdAt to updatedAt
- Dashboard widget checkboxes use defaultChecked
- Report builder field defaults may not remount after a source change in some browsers
- Structured filters only; no JQL parser
- Dashboard widgets are not drag-resized
- Google and Microsoft calendars remain unconfigured
- AppShell hydration overlay remains a known inspector artifact

## 14. Outstanding decisions

- Sprint capacity still uses the historical parent-plus-child sum until an approved setting change
- Project automations fire on every matching event; repeated updates use timestamped event keys
- Report sources never return project rows without an authenticated viewer

## 15. Next phase plan

Phase 8: security, permissions, audit, performance, accessibility, responsive layouts, integration reliability, data integrity, browser workflows, and production checks. Do not mark Google or Microsoft calendars operational without real credentials and event tests.
