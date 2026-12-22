# Phase 1 — Project and work item foundation

Closeout date: 22 Dec 2026

Phase 1 extends the existing project and issue architecture. It does not replace membership, unlimited parent-child hierarchy, or sprint inheritance.

## 1. Features implemented

- Project portfolio with scopes: all, mine, managed, contributing, archived, completed, on hold, draft, favorites, recently viewed
- Table and card portfolio views, search, favorites
- Expanded project create and settings: type, methodology, priority, visibility, dates, owners, department, business unit, budget, planned effort, sprint duration, estimation method, template
- Project lifecycle states with authorized transitions
- Project overview metrics from live database data, including documented definitions
- Expanded project roles and a permission matrix that preserves `LEAD` / `MEMBER` / `VIEWER`
- Membership history
- Project templates
- Configurable work item type catalog
- Extra issue fields: start date, remaining estimate, acceptance criteria, definition of done, technical notes, resolution notes
- Labels, components, named issue links, watchers, collaborators
- Configurable workflow transitions
- Activity history for label and dependency events

## 2. Existing features reused

- `projects`, `project_members`, `workflow_statuses`, `issues`, `sprints`, comments, activity, time tracking
- Unlimited parent-child hierarchy and recursive sprint synchronization
- Existing issue drawer, board, backlog, and standup routes
- Server-side project membership checks

## 3. Routes added

None. Phase 1 extends `/projects` and `/projects/[id]`.

## 4. Routes modified

- `/projects` — portfolio filters, table/card views, expanded create form
- `/projects/[id]` — overview metrics, members/history, settings, issue drawer work panel
- `/projects/[id]/board`, `/backlog`, `/standup` — unchanged behavior, still reachable

## 5. Database migrations

- `drizzle/0019_reflective_madelyne_pryor.sql`
- New tables: `project_templates`, `project_favorites`, `project_recent_views`, `project_member_history`, `work_item_types`, `project_labels`, `issue_labels`, `project_components`, `issue_components`, `issue_links`, `issue_watchers`, `issue_collaborators`, `workflow_transitions`
- Project and issue columns for lifecycle, planning, and extra work-item fields
- Backfill: archive status, work item types, templates, open workflow transitions for existing projects

## 6. Services added

- `src/lib/project-role-permissions.ts`
- `src/lib/workflow-transitions.ts`
- `src/lib/issue-links.ts`
- `src/lib/project-metrics.ts`
- `src/db/queries/work.ts`
- `src/actions/work/foundation.ts`

## 7. Shared components added

- `src/components/projects/project-favorite-button.tsx`
- `src/components/issues/issue-work-panel.tsx`
- Expanded `src/components/projects/project-forms.tsx`

## 8. Permission changes

Project roles now include administrator, manager, product owner, scrum master, developer, QA, designer, business analyst, contributor, viewer, and stakeholder. Capability checks live in the role matrix. Organization admins keep existing override behavior. Hidden UI is not treated as security.

## 9. Integration changes

None.

## 10. Tests added

- `src/tests/work-foundation.test.ts`

## 11. Test results

Previous automated run after Phase 1 implementation:

- `npm run typecheck` passed
- `npm run lint` passed
- `npm test` passed: 25 files, 162 tests
- `npm run build` passed: 129 routes

Existing hierarchy database tests remained green.

## 12. Browser workflows tested

Logged in as Super Admin against the local app:

- Portfolio lists CORE and DEMO with status, type, lead, and favorite
- CORE overview shows live progress, counts, logged hours, health, and sprint points
- CORE settings: expanded fields, lifecycle, open transitions, created label `frontend` and component `Board`
- CORE-1 drawer: extra fields, watch, attach label and component, relate to CORE-2
- Activity recorded label added and dependency created
- Issues list still shows unlimited hierarchy (`CORE-5` child of `CORE-3`)
- Board, backlog, and standup still load Sprint 1
- Members tab shows expanded roles
- Created project `KOPS` from the Kanban operations template

## 13. Known limitations

- Selecting a template applies the template type, methodology, sprint duration, and estimation method. User overrides on those fields are replaced by the template.
- Organization visibility is stored; membership is still required to open a project.
- External collaborators are deferred.
- Workflow required fields, validators, and approval screens are not in this phase.
- Dashboard widget customization is deferred.
- Assignment by workload, skills, and leave is deferred to later planning work.
- Next.js hydration overlay on `AppShell` still appears in development.

## 14. Outstanding decisions

- Sprint capacity still sums story points on every sprint issue, including parents and children. Phase 2 must keep that default and explain it.
- Parallel active sprints remain prohibited.

## 15. Next phase plan

Phase 2: advanced backlog, three-panel sprint planning, capacity engine with the current aggregation as default, sprint commitment snapshots, scope history, completion destination selection, Scrum reports, and Kanban boards that do not require a sprint.
