# Phase 6 — Advanced planning and delivery

Closeout date: 22 Dec 2026

Phase 6 adds releases, milestones, richer dependency planning, risks, decisions, QA test management, cross-project roadmaps, and capacity planning. Linked work is counted once. Failed tests do not mark bugs fixed. Dependency conflicts warn and do not move dates. Sprint capacity still uses the historical parent-plus-child story-point sum.

## 1. Features implemented

- Project releases with version, owner, dates, status, deployment status, linked work, checklist, generated notes, and readiness
- Release progress counts each linked issue once
- Release readiness is `AT_RISK` when unresolved bugs or failed tests exist
- Project milestones with owner, due date, sprint, release, completion criteria, linked work, and overdue indication
- Milestone progress counts each linked issue once
- Risk register with probability, impact, severity, owner, mitigation, linked issue, and status
- Decision log with context, options, selected decision, owner, and related issue
- QA suites, cases, runs, executions, and one-time bug creation from a failed test
- Failed tests do not change the linked requirement or bug status
- Initiatives with linked projects and epics
- Cross-project roadmap showing visible projects, initiatives, epics, releases, and milestones
- Capacity page for the active sprint using working days, leave, holidays, and the documented aggregation
- Named issue links store dependency kind and blocker reason
- Cross-project named links are allowed when the viewer can see both projects
- Parent-child cross-project links remain prohibited
- Calendar view includes milestone due dates and release dates
- Project overview shows upcoming milestones, open risks, and releases

## 2. Existing features reused

- Project membership and `canManageProject` / `canCreateIssue`
- Issue creation, workflow statuses, and issue keys
- Sprint records, leave, holidays, and capacity aggregation
- Named issue links and cycle checks
- Project calendar and timeline views
- Audit logging

## 3. Routes added

- `/projects/[id]/releases`
- `/projects/[id]/releases/[releaseId]`
- `/projects/[id]/delivery`
- `/projects/[id]/qa`
- `/projects/[id]/qa/runs/[runId]`
- `/projects/[id]/capacity`

## 4. Routes modified

- `/projects/[id]?tab=overview` shows milestones, risks, and releases
- `/projects/[id]/views` calendar includes milestones and releases
- `/projects/roadmap` shows initiatives, releases, and milestones
- Project section navigation includes Releases, Delivery, QA, and Capacity
- Work Management navigation includes Roadmap
- Issue link form accepts dependency kind and blocker reason

## 5. Database migrations

- `drizzle/0024_flippant_titanium_man.sql`
- `drizzle/0025_amused_jack_power.sql`
- Tables: `project_releases`, `release_issues`, `release_checklist_items`, `project_milestones`, `milestone_issues`, `project_risks`, `project_decisions`, `test_suites`, `test_cases`, `test_runs`, `test_executions`, `project_initiatives`, `initiative_projects`, `initiative_epics`
- `issue_links` gained `dependency_kind`, `owner_id`, `due_date`, `status`, and `blocker_reason`

## 6. Services added

- `src/lib/delivery.ts`
- `src/db/queries/delivery.ts`
- `src/actions/delivery/delivery.ts`
- Scheduling helpers in `src/lib/schedule.ts` for finish-to-start, start-to-start, finish-to-finish, and start-to-finish warnings

## 7. Shared components added

- `src/components/delivery/delivery-forms.tsx`

## 8. Permission changes

- Managers create and update releases, milestones, risks, decisions, and initiatives
- Contributors can create QA suites, cases, runs, and executions
- Viewers can open delivery pages when they are project members
- Server actions enforce membership and project permissions

## 9. Integration changes

- No CI/CD integration was added
- Google and Microsoft calendars remain fail-closed from Phase 5

## 10. Tests added

- `src/tests/delivery.test.ts`

## 11. Test results

- `npm run typecheck` passed
- `npm run lint` passed
- `npm test` passed: 30 files, 189 tests
- `npm run build` passed: 151 routes, including capacity, delivery, QA, and releases

## 12. Browser workflows tested

- Created CORE launch 1.0.0, linked CORE-4, and generated release notes
- Release detail showed progress 1/1 and readiness `AT_RISK` after one failed test
- Created milestone CORE freeze due 2026-12-30 and linked CORE-4; progress 1/1 (100%)
- Created risk `CORE-3 still blocked` with probability 4, impact 4, severity CRITICAL
- Recorded decision `Keep Sprint 1 open until CORE-3 unblocks`
- Created initiative `CORE platform delivery` and linked CORE-6
- Created suite CORE smoke, case CORE-TC-001, and run CORE launch smoke
- Marked CORE-TC-001 FAIL and created CORE-8 once
- CORE-4 remained Done after the failed test
- Capacity page showed Sprint 1 at 25 committed / 22 remaining, 9 working days, 72 hours, historical parent-plus-child aggregation
- Overview showed CORE freeze, the open risk, and release 1.0.0
- Calendar showed `Milestone · CORE freeze` on 30 Dec 2026 and `Release · 1.0.0` on 31 Dec 2026
- Cross-project roadmap showed the initiative, CORE-6, release 1.0.0, and CORE freeze
- Sprint 1 was left active

## 13. Known limitations

- Release and epic burndown charts are not separate chart pages yet
- Milestone, risk, decision, and test-case full edit screens are limited; risks can change status
- Initiative project linking beyond the creating project is stored, but the delivery page currently links epics from the current project
- CI/CD deployment status is a stored field, not a live pipeline
- Google and Microsoft calendars remain unconfigured
- AppShell hydration overlay remains a known inspector artifact

## 14. Outstanding decisions

- Sprint capacity still uses the historical parent-plus-child sum until an approved setting change
- Cross-project named links stay allowed; parent-child cross-project links stay prohibited
- Failed tests never auto-close or auto-fix bugs

## 15. Next phase plan

Phase 7: reuse the existing HRMS automation engine, then add project workflow automation, dashboards, agile reports, saved filters, and a report builder. Do not execute user-supplied JavaScript or SQL.
