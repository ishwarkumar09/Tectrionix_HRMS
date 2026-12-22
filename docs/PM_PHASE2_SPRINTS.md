# Phase 2 — Backlog, boards and sprint engine

Closeout date: 22 Dec 2026

Phase 2 extends the existing sprint, backlog, and board architecture. It does not replace unlimited hierarchy, sprint inheritance, membership, or the historical parent-plus-child story-point sum.

## 1. Features implemented

- Backlog grouping by parent/epic, priority, assignee, and type
- Backlog quick filters: unassigned, unestimated, blocked, has due date
- Bulk selection and bulk move to backlog or a sprint, with optional scope-change reason
- Three-panel sprint planning workspace: ranked backlog, sprint scope, team capacity
- Capacity engine with documented aggregation. Default remains `ALL_ISSUES`
- Working-day, holiday, leave, and daily-hours capacity hours
- Sprint extra fields: description, owner, duration, estimation method, planning notes
- Sprint start requires complete dates and records a commitment snapshot
- Sprint start preview: unassigned work, capacity, unresolved dependencies, goal, commitment
- Scope-change history for add, remove, reassign, and estimate changes after start
- Daily remaining/completed/scope snapshots for burndown
- Sprint completion with destination selection: backlog, next planned sprint, or a chosen planned sprint
- Incomplete work is never marked Done automatically
- Historical `committedPoints` is not rewritten after start
- Scrum reports from live snapshots and current sprint data
- Kanban boards for KANBAN, HYBRID, and WATERFALL projects without requiring an active sprint
- Board WIP limits
- Cancel planned sprint

## 2. Existing features reused

- `sprints`, `issues`, `sprint_issue_history`, workflow statuses, membership
- Parent sprint inheritance and recursive descendant synchronization
- Existing board drag-and-drop and backlog rank/move
- Existing standup route
- Organization holidays and approved leave
- One active sprint per project unique index

## 3. Routes added

- `/projects/[id]/planning`
- `/projects/[id]/reports`

## 4. Routes modified

- `/projects/[id]/backlog` — grouping, quick filters, bulk move, extra sprint fields, start preview, completion destination
- `/projects/[id]/board` — Kanban project-wide issues when methodology allows, WIP limits, remaining points
- `/projects/[id]/standup` — Kanban projects use project issues
- `/projects/[id]?tab=settings` — capacity aggregation and daily hours
- `/projects/[id]?tab=overview` — documented capacity aggregation

## 5. Database migrations

- `drizzle/0020_wealthy_guardsmen.sql`
- New tables: `sprint_commitment_snapshots`, `sprint_scope_changes`, `sprint_daily_snapshots`, `board_wip_limits`
- Project columns: `capacity_aggregation` default `ALL_ISSUES`, `daily_hours` default 8
- Sprint columns: description, owner, duration, estimation method, planning notes, started at, cancelled at

## 6. Services added

- `src/lib/capacity.ts`
- `src/services/sprints/snapshots.ts`
- Expanded `src/lib/sprint-planning.ts`
- Expanded `src/db/queries/sprints.ts` and `src/db/queries/board.ts`
- Expanded `src/actions/sprints/sprints.ts`

## 7. Shared components added

- `src/components/planning/sprint-planning-workspace.tsx`
- `src/components/board/wip-limit-form.tsx`

## 8. Permission changes

Sprint start, complete, cancel, bulk move, and WIP updates continue to use existing sprint and issue permissions. Hidden controls are not treated as security.

## 9. Integration changes

None.

## 10. Tests added

- `src/tests/capacity.test.ts`
- Expanded `src/tests/sprints.test.ts`

## 11. Test results

- `npm run typecheck` passed
- `npm run lint` passed
- `npm test` passed: 26 files, 169 tests
- `npm run build` passed: 131 routes, including `/projects/[id]/planning` and `/projects/[id]/reports`

## 12. Browser workflows tested

Logged in as Super Admin against the local app:

- CORE backlog shows grouping, quick filters, bulk destination, Sprint 1 active, and Sprint 2 planned
- Blocked quick filter shows only CORE-3
- CORE-5 still follows its parent sprint
- Sprint 2 created as planned: 29 Dec 2026 → 11 Jan 2027
- Planning workspace shows Sprint 2, 0/40 points, and Super Admin working-day capacity
- Reports show live scope, remaining, completed, and original commitment versus current scope
- CORE board still shows Sprint 1 cards; WIP limit saved
- Start preview dialog opened
- Complete modal shows completed CORE-4, unfinished work, and destination Backlog / next Sprint 2 / selected Sprint 2
- Sprint 1 was left active so demo data remains
- KOPS Kanban board loads without an active sprint
- Created KOPS-1 `Kanban flow check` and moved it to In Progress

## 13. Known limitations

- Capacity aggregation is configurable, but the default still sums parents and children
- Parallel active sprints remain prohibited
- Swimlanes, classes of service, and cumulative flow are deferred to later reporting work
- Saved backlog filters are deferred to Phase 3 saved views
- Concurrent edit conflict detection is limited to persisted rank and sprint moves; there is no operational transform
- Next.js hydration overlay on `AppShell` still appears in development

## 14. Outstanding decisions

- Whether a future approved migration should change the default aggregation away from `ALL_ISSUES`
- Parallel sprints remain a board-level product decision and stay off

## 15. Next phase plan

Phase 3: shared view architecture, list/timeline/Gantt/calendar/roadmap/workload/dependency views, and saved views. Existing board and backlog routes stay in place.
