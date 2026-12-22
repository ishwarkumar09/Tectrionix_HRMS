# Project management implementation checklist

Central tracker for the enterprise project-management initiative. A module is complete only when list, detail, create, edit, archive where appropriate, search, filters, validation, server-side permissions, persistence, tests, and browser verification are done.

Legend: `[ ]` not started · `[~]` partial existing · `[x]` complete for the current phase · `[-]` deferred

## Phase 0 — Audit

- [x] Inspect routes, schema, issues, sprints, boards, backlogs, standups, time tracking, permissions, and shared components
- [x] Feature matrix with required statuses
- [x] Map Jira concepts to the existing architecture
- [x] Database and backend architecture
- [x] UI/UX plan
- [x] Google and Microsoft calendar design
- [x] Phased checklist

## Phase 1 — Project and work item foundation

- [x] Project portfolio filters, table and card views
- [x] Expanded project creation and settings
- [x] Project lifecycle states with authorization
- [x] Project overview dashboard from live data
- [x] Expanded project members, roles, and membership history
- [x] Project role permission matrix
- [x] Project templates
- [x] Configurable work item types catalog
- [x] Advanced issue details
- [x] Labels
- [x] Components
- [x] Named issue relationships
- [x] Watchers and collaborators
- [x] Configurable workflow transitions
- [x] Activity history for new work-item events
- [x] Preserve unlimited hierarchy and sprint inheritance
- [x] Phase 1 tests and browser verification

## Phase 2 — Backlog, boards and sprint engine

- [x] Advanced backlog views and bulk actions
- [x] Three-panel sprint planning workspace
- [x] Capacity engine with documented aggregation
- [x] Sprint commitment snapshot
- [x] Active sprint board improvements
- [x] Sprint scope history
- [x] Sprint completion with destination selection
- [x] Scrum reports
- [x] Kanban boards independent of sprints

## Phase 3 — Multiple views and planning

- [x] Shared view architecture
- [x] List, board, backlog, timeline, Gantt, calendar, roadmap, workload, dependency views
- [x] Saved views

## Phase 4 — Collaboration

- [x] Threaded comments, mentions, issue references, reactions
- [x] Watchers and activity streams
- [x] Project channels and direct messaging
- [x] Attachments and announcements

## Phase 5 — Meetings and calendar integrations

- [x] Meeting management, notes, action items
- [x] Sprint ceremonies connected to existing standups
- [x] Unified calendar architecture
- [x] Google Calendar OAuth and API implemented, fail-closed without credentials
- [x] Microsoft Graph OAuth and API implemented, fail-closed without credentials
- [x] Google Meet and Microsoft Teams conference request path implemented
- [x] Availability and event synchronization
- [-] Mark external calendars operational only after real credential tests

## Phase 6 — Advanced planning and delivery

- [x] Releases, milestones, dependencies
- [x] Risks and decisions
- [x] QA test management
- [x] Cross-project roadmaps
- [x] Capacity planning

## Phase 7 — Automation and analytics

- [x] Project workflow builder and automation
- [x] Dashboards and agile reports
- [x] Saved filters and report builder

## Phase 8 — Enterprise readiness

- [x] Security, permissions, audit, performance, accessibility
- [x] Responsive layouts and browser workflows
- [x] Integration reliability and production checks

## Preserve throughout

- [x] Unlimited issue hierarchy
- [x] Parent-child sprint inheritance and recursive synchronization
- [x] Project membership restrictions
- [x] Parent completion acknowledgement
- [x] Cross-project parent prohibition
- [x] Circular hierarchy prohibition
- [x] Story points kept separate from logged hours
- [x] Incomplete sprint work is not auto-completed
- [x] Sprint capacity parent+child counting until an approved setting changes it
