# Phase 0 — Project management product and technical audit

Audit date: 22 Dec 2026  
Scope: existing Tectrionix HRMS work-management surfaces compared with the enterprise project management master request.  
This document is the Phase 0 deliverable for the project-management initiative. Later phases extend the current architecture. They do not replace it.

The earlier HRMS Phase 0 audit remains in `docs/PHASE0_AUDIT.md`. This audit covers Projects, Issues, Boards, Backlogs, Sprints, Standups, Time Tracking, and the collaboration and planning gaps around them.

## 1. Current application

The repository is a working single-organization HRMS plus a first-generation agile work-management system.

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

- Authentication, employees, roles, attendance, leave, hiring, payroll, talent, experience, automation, analytics
- Projects, membership, issues, unlimited parent-child hierarchy, boards, backlogs, sprints, standups
- Issue time tracking and timesheets
- In-app notifications, global search, reports, settings, audit

## 2. Existing work-management inventory

### Routes

- `/projects` — project directory table
- `/projects/[id]` — issues, overview counts, members, settings
- `/projects/[id]/board` — active sprint board
- `/projects/[id]/backlog` — backlog and sprint planning
- `/projects/[id]/standup` — active-sprint standup grouping
- `/my-work` — assigned issues
- `/time-tracking` — timers and work logs
- `/timesheets` — submit and approve
- `/reports` — includes sprint velocity

There is no portfolio, templates, list/timeline/gantt/calendar/roadmap/workload/dependency view, releases, meetings, chat, QA, or project automation route.

### Database

Project tables from migrations `0005`, `0006`, `0007`, and `0009`:

| Table | Purpose |
|---|---|
| `projects` | Name, key, description, issue counter, lead, archive timestamp |
| `project_members` | Composite membership with `LEAD`, `MEMBER`, `VIEWER` |
| `workflow_statuses` | Per-project statuses with `TODO`, `IN_PROGRESS`, `DONE` |
| `sprints` | Name, goal, dates, capacity points, planned/active/completed |
| `issues` | Key, title, description, type, priority, status, sprint, parent, assignee, reporter, story points, estimate minutes, blocked flag, rank, due date |
| `sprint_issue_history` | Completion snapshot by issue key |
| `issue_comments` | Flat comments |
| `activity_logs` | Issue and project activity |
| `time_entries` | Timer and manual work logs |

There are no tables for templates, labels, components, issue links, watchers, collaborators, workflow transitions, releases, milestones, meetings, chat, risks, test cases, or calendar connections.

### Backend

- Actions: `src/actions/projects/projects.ts`, `src/actions/issues/issues.ts`, `src/actions/issues/board.ts`, `src/actions/sprints/sprints.ts`
- Queries: `src/db/queries/projects.ts`, `issue-hierarchy.ts`, `sprints.ts`, `board.ts`, `time-tracking.ts`
- Hierarchy service: `src/services/issues/hierarchy.ts`
- Access: `src/lib/project-access.ts`
- Constants: `src/lib/project-constants.ts`

Authorization is server-side. Project membership is required unless the user is a Super Admin or Admin. Hidden navigation is not treated as security.

### Tests

- `src/tests/projects.test.ts`
- `src/tests/sprints.test.ts`
- `src/tests/board.test.ts`
- `src/tests/issue-hierarchy.test.ts`
- `src/tests/issue-hierarchy-db.test.ts`
- `src/tests/time-tracking.test.ts`

## 3. Issue hierarchy rules that must be preserved

1. Unlimited parent-child hierarchy.
2. An issue can contain child issues and also belong to a parent.
3. New child issues inherit their parent's sprint.
4. Moving a parent to another sprint synchronizes descendants recursively.
5. Reparenting adopts the new parent's sprint.
6. Parent completion warns when descendants are incomplete.
7. The user can explicitly acknowledge and continue.
8. Parent status and child status remain independent.
9. Cross-project parent relationships are prohibited.
10. Circular hierarchy is prohibited.
11. Existing database integrity constraints remain effective, including `issues_parent_not_self` and `ON DELETE RESTRICT` on `parent_id`.
12. Existing permissions remain in force.

Do not replace this with a fixed three-level Jira hierarchy.

## 4. Sprint and capacity rules that must be preserved

- One active sprint per project is enforced by `sprints_one_active_per_project_uidx`.
- Sprint statuses today are `PLANNED`, `ACTIVE`, and `COMPLETED`.
- Capacity is a project-sprint integer `capacity_points`, default 40.
- Used capacity is `sumStoryPoints()`, which adds every sprint issue's story points, including parents and children.
- Incomplete issues are not marked Done when a sprint completes.
- Unfinished work moves to backlog or the next planned sprint.
- `sprint_issue_history` stores completion snapshots.

The parent-plus-child story-point sum is an open product decision from the earlier quality audit. Phase 2 must audit it, keep the current calculation until a setting changes it, and explain the selected aggregation in the UI.

## 5. Jira concepts mapped to this architecture

| Jira concept | Current mapping | Decision |
|---|---|---|
| Project | `projects` | Extend fields; keep key, membership, archive |
| Issue | `issues` | Keep table and terminology |
| Epic / Story / Task / Bug | `issues.type` | Keep existing types; add configurable catalog |
| Sub-task | Child issue via `parent_id` | Keep unlimited hierarchy; do not add a second subtask table |
| Parent link | `issues.parent_id` | Keep; do not reuse for named dependencies |
| Issue link | Missing | New `issue_links` table |
| Board | Active sprint + workflow statuses | Extend later for Kanban without sprints |
| Backlog | Issues with no sprint or planned sprint | Extend views and bulk actions |
| Sprint | `sprints` | Extend lifecycle, snapshots, capacity engine |
| Workflow | `workflow_statuses` | Add transitions; keep categories |
| Component / Label | Missing | New project-scoped tables |
| Version / Release | Missing | Phase 6 |
| Comment | `issue_comments` | Extend in Phase 4 |
| Watcher | Missing | Phase 1 foundation, Phase 4 notifications |
| Permission scheme | Org RBAC + project role | Expand project roles and matrix |
| JQL | Missing | Structured filters first; no raw SQL |

## 6. Feature matrix

Statuses:

- Existing and verified
- Partially implemented
- Missing
- Needs redesign
- Requires external integration
- Requires business decision

| Module | Status | Notes |
|---|---|---|
| 1. Project Overview | Partially implemented | Status counts and active sprint points. No health, budget, workload, risks, or widgets. |
| 2. Project Portfolio | Partially implemented | Active project table with name, key, lead. No lifecycle filters, cards, favorites, or recent views. |
| 3. Project Management | Partially implemented | Create, update, archive. Missing type, dates, owners, budget, methodology. |
| 4. Project Settings | Partially implemented | Name, key, description, lead, statuses. |
| 5. Project Members | Partially implemented | Add/remove `LEAD`/`MEMBER`/`VIEWER`. No history, workload, or expanded roles. |
| 6. Project Templates | Missing | |
| 7. Epics and Initiatives | Partially implemented | Epic is an issue type. No initiative entity or epic board. |
| 8. Issues and Tasks | Partially implemented | Create, edit, assign, status, comments, activity, time. Missing labels, components, extra fields, watchers. |
| 9. Subtasks and Hierarchy | Existing and verified | Unlimited tree, inherit sprint, cycle prevention, completion acknowledgement. |
| 10. Product Backlog | Partially implemented | Ranked planning board with sprint assignment. Limited grouping and bulk actions. |
| 11. Sprint Planning | Partially implemented | Create/edit/start/complete sprints and move issues. No three-panel capacity workspace. |
| 12. Active Sprint | Partially implemented | Board requires an active sprint. |
| 13. Scrum Boards | Partially implemented | Drag-and-drop by status, filters, hierarchy progress. |
| 14. Kanban Boards | Missing | Board currently requires an active sprint. |
| 15. Timeline and Gantt | Missing | |
| 16. Roadmaps | Missing | |
| 17. Calendar | Missing | Leave calendar exists and must stay separate. |
| 18. Team Management | Partially implemented | Membership only. |
| 19. Workload and Capacity | Partially implemented | Sprint capacity points only. Parent+child sum is a business decision. |
| 20. Dependencies | Partially implemented | `is_blocked` flag. No named links or dependency graph. |
| 21. Releases and Versions | Missing | |
| 22. Meetings and Scheduling | Partially implemented | Standup view of sprint issues. No meeting records. |
| 23. Team Chat | Missing | |
| 24. Issue Discussions | Partially implemented | Flat comments. No threads, mentions, reactions, or edit history. |
| 25. Mentions and Notifications | Partially implemented | Assign, comment, status, sprint notifications. No mentions. |
| 26. Documents and Attachments | Missing for projects | HR document stores exist and must not be reused as public project files. |
| 27. Time Tracking | Existing and verified | Timer, manual entry, billable flag, timesheets. Keep separate from story points and attendance. |
| 28. Goals and Milestones | Missing | Talent OKRs exist and must stay separate from project milestones. |
| 29. Risk and Issue Management | Partially implemented | Blocked flag and reason. No risk register or decisions. |
| 30. QA and Test Management | Missing | |
| 31. Automation and Workflows | Partially implemented | Org workflow engine exists. Project issue triggers are missing. Status changes currently allow any project status. |
| 32. Project Reports | Partially implemented | Velocity and CSV reports. No burndown, CFD, or report builder for issues. |
| 33. Activity and Audit | Partially implemented | Issue activity and audit logs exist. |
| 34. Global Work Search | Partially implemented | Projects and issues, permission-aware. |
| 35. Integrations | Requires external integration | Integration center lists calendar as `NOT_CONFIGURED`. Google and Microsoft credentials are absent. |

## 7. Dependency map

```
Auth / RBAC / Employees
        │
        ▼
Projects ── membership ── workflow statuses
   │              │
   │              └── project role matrix
   ├── issues ── parent hierarchy ── sprint inheritance
   │      ├── comments / activity / time entries
   │      ├── labels / components / watchers / links
   │      └── workflow transitions
   ├── sprints ── board / backlog / standup / velocity
   ├── templates
   └── later: releases, meetings, chat, QA, risks, calendar
```

Implementation order:

1. Project and work-item foundation
2. Backlog, boards, sprint engine
3. Multiple views
4. Collaboration
5. Meetings and calendars
6. Releases, risks, QA
7. Project automation and analytics
8. Enterprise readiness

## 8. Database and backend architecture

Reuse `projects`, `project_members`, `workflow_statuses`, `sprints`, `issues`, `sprint_issue_history`, `issue_comments`, `activity_logs`, and `time_entries`.

Phase 1 adds only missing models:

- Project lifecycle and planning fields on `projects`
- `project_templates`
- `project_favorites` and `project_recent_views`
- `project_member_history`
- `work_item_types`
- `project_labels` and `issue_labels`
- `project_components` and `issue_components`
- `issue_links`
- `issue_watchers` and `issue_collaborators`
- `workflow_transitions`
- Additional work-item fields on `issues`

Later phases add releases, milestones, meetings, chat, risks, tests, calendar connections, sprint snapshots, and saved views only when those modules are implemented.

Rules:

- Foreign keys, unique constraints, and indexes
- Zod validation
- Server-side authorization
- Transactions for multi-record writes
- No mock dashboard data
- Pagination-friendly queries
- Named issue links stay separate from `parent_id`

## 9. UI/UX plan

Keep the existing black-and-white direction, page header, tabs, data table, dialogs, drawers, and form patterns.

Phase 1:

- Portfolio filters and table/card views
- Expanded project create and settings
- Real overview metrics with definitions
- Member roles from the permission matrix
- Issue drawer fields for labels, components, watchers, links, and extra details
- Project navigation that keeps existing routes

Later phases add the shared view selector, three-panel sprint planning, Kanban without sprints, timeline, Gantt, calendar, roadmap, workload, and dependency views.

## 10. Calendar integration design

Meetings must work with an internal calendar when no external provider is connected.

Provider-independent services:

- `CalendarProvider`
- `GoogleCalendarProvider`
- `MicrosoftCalendarProvider`
- `InternalCalendarProvider`
- `CalendarConnectionService`
- `CalendarSyncService`
- `MeetingService`
- `AvailabilityService`

Rules:

- Store refresh tokens on the server only
- Use least-privilege OAuth scopes
- Map internal meetings to external event IDs
- Treat unknown availability as unknown, never as free
- Do not mark Google or Microsoft operational until real OAuth and event workflows are tested
- External calendar updates must not silently change sprint dates, deadlines, or issue ownership

Current state: `.env.example` has no Google or Microsoft client credentials. Phase 5 can implement the internal meeting system and provider interfaces. External providers stay unconfigured until credentials exist.

## 11. Business decisions

These stay open unless a later phase records an approved change:

1. Sprint capacity currently sums parent and child story points. Preserve that until a setting changes it.
2. Project visibility remains membership-based. Organization-wide visibility is stored only if access rules stay explicit.
3. External project collaborators are deferred because accounts are employee-linked Better Auth users.
4. Google Calendar and Microsoft Graph require real credentials before they can be marked operational.
5. Existing issue types `EPIC`, `STORY`, `TASK`, `BUG` and priorities `LOW`, `MEDIUM`, `HIGH`, `URGENT` remain valid.
6. Existing project roles `LEAD`, `MEMBER`, `VIEWER` remain valid and map into the expanded matrix.
7. Existing projects keep open status transitions until an administrator restricts them.

## 12. Risks

- Changing hierarchy or sprint inheritance would break verified behavior.
- Silently changing capacity math would rewrite historical sprint interpretation.
- Duplicating issues as HR tickets, talent goals, or helpdesk records would split the product.
- Fake calendar integrations would violate the master request.
- Loading every issue to compute dashboard totals will not scale.

## 13. Phase 0 conclusion

The current system is a usable agile core: projects, membership, unlimited issue hierarchy, sprints, board, backlog, standup, comments, activity, and time tracking.

It is not yet an enterprise project-management platform. Portfolio, templates, labels, components, named links, workflow transitions, Kanban without sprints, planning views, collaboration, meetings, calendars, releases, QA, and project analytics are missing or partial.

Phase 1 starts by extending the existing project and issue model without replacing hierarchy, membership, or sprint behavior.
