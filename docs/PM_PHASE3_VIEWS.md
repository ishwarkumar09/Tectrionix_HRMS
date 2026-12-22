# Phase 3 — Multiple views and planning

Closeout date: 22 Dec 2026

Phase 3 adds a shared work-view architecture on top of the existing issues, sprints, links, membership, and time logs. Board and backlog routes stay in place.

## 1. Features implemented

- Shared view selector: list, board, backlog, timeline, Gantt, calendar, roadmap, workload, dependencies
- Shared filters in the URL: search, assignee, status, sprint, blocked, scale, calendar mode, date
- List view with configurable columns, pagination, and CSV export
- Timeline and Gantt with parent date rollups, drag-to-shift, and explicit date forms
- Real finish-to-start dependency graph and zero-slack critical path
- Date-conflict warnings that do not move dependent work
- Calendar month view of issue and sprint dates
- Project roadmap of epics and milestones
- Cross-project roadmap limited to projects the user can access
- Workload view with story points, estimate hours, logged hours, capacity, leave, and overdue work kept separate
- Dependency view with named links, blocked flags, cycle detection, and conflict warnings
- Saved views, private or shared with project members

## 2. Existing features reused

- `issues`, `sprints`, `issue_links`, project membership, workflow statuses
- Existing board and backlog routes
- Organization holidays, approved leave, and completed time entries
- Issue drawer links via `?issue=`
- Server-side project access checks

## 3. Routes added

- `/projects/[id]/views`
- `/projects/roadmap`
- `/api/projects/[id]/views/export`

## 4. Routes modified

- `/projects` — roadmap link
- `/projects/[id]` — Views, Planning, and Reports navigation
- Project section navigation now includes Views

## 5. Database migrations

- `drizzle/0021_lonely_punisher.sql`
- New table: `saved_views`

## 6. Services added

- `src/lib/work-views.ts`
- `src/lib/schedule.ts`
- `src/db/queries/views.ts`
- `src/actions/views/views.ts`

## 7. Shared components added

- `src/components/views/saved-view-form.tsx`
- `src/components/views/schedule-form.tsx`
- `src/components/views/timeline-board.tsx`

## 8. Permission changes

Viewing uses existing project membership. Saving a view requires project access. Deleting a saved view requires ownership or organization admin. Rescheduling requires existing issue update permission. CSV export uses the same membership check.

## 9. Integration changes

None. Calendar is internal. Google and Microsoft calendar remain Phase 5.

## 10. Tests added

- `src/tests/schedule.test.ts`

## 11. Test results

- `npm run typecheck` passed
- `npm run lint` passed
- `npm test` passed: 27 files, 176 tests
- `npm run build` passed: 133 routes, including `/projects/[id]/views` and `/projects/roadmap`

## 12. Browser workflows tested

Logged in as Super Admin:

- CORE list view shows CORE-1 through CORE-5
- Saved view `CORE list` persisted and reappeared
- Blocked filter preserved when switching from timeline to list, showing only CORE-3
- Gantt showed documented critical path `CORE-1`, duration 16 days
- CORE-4 due date changed from 20 Dec 2026 to 21 Dec 2026 and persisted
- Dependency view showed `CORE-1 RELATES_TO CORE-2` and `CORE-2 BLOCKS CORE-3`
- Workload showed Super Admin open issues, 22 points, estimate hours, logged hours, and 72 capacity hours
- December calendar showed issue and sprint dates
- Created epic CORE-6 and saw it on the project roadmap
- Cross-project roadmap listed CORE, DEMO, and KOPS without exposing inaccessible projects
- CSV export of blocked work returned CORE-3 only
- CORE issues navigation now includes Views, Planning, and Reports

## 13. Known limitations

- Baseline versus current Gantt comparison needs stored baseline dates
- Initiatives, releases, and meetings are later phases
- Calendar meeting creation is deferred to Phase 5
- Start-to-start, finish-to-finish, and start-to-finish dependency types are not stored yet
- Drag scheduling shifts one issue and does not cascade
- Column resize and reorder on the list view reuse the existing issues table rather than a second table manager
- Next.js hydration overlay on `AppShell` still appears in development

## 14. Outstanding decisions

- Whether Gantt baselines should be captured at sprint start or project baseline events
- Whether roadmap should later include non-epic parent issues by default

## 15. Next phase plan

Phase 4: threaded comments, mentions, issue references, reactions, watchers, activity streams, project channels, direct messaging, attachments, and announcements.
