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

- [ ] Project portfolio filters, table and card views
- [ ] Expanded project creation and settings
- [ ] Project lifecycle states with authorization
- [ ] Project overview dashboard from live data
- [ ] Expanded project members, roles, and membership history
- [ ] Project role permission matrix
- [ ] Project templates
- [ ] Configurable work item types catalog
- [ ] Advanced issue details
- [ ] Labels
- [ ] Components
- [ ] Named issue relationships
- [ ] Watchers and collaborators
- [ ] Configurable workflow transitions
- [ ] Activity history for new work-item events
- [ ] Preserve unlimited hierarchy and sprint inheritance
- [ ] Phase 1 tests and browser verification

## Phase 2 — Backlog, boards and sprint engine

- [ ] Advanced backlog views and bulk actions
- [ ] Three-panel sprint planning workspace
- [ ] Capacity engine with documented aggregation
- [ ] Sprint commitment snapshot
- [ ] Active sprint board improvements
- [ ] Sprint scope history
- [ ] Sprint completion with destination selection
- [ ] Scrum reports
- [ ] Kanban boards independent of sprints

## Phase 3 — Multiple views and planning

- [ ] Shared view architecture
- [ ] List, board, backlog, timeline, Gantt, calendar, roadmap, workload, dependency views
- [ ] Saved views

## Phase 4 — Collaboration

- [ ] Threaded comments, mentions, issue references, reactions
- [ ] Watchers and activity streams
- [ ] Project channels and direct messaging
- [ ] Attachments and announcements

## Phase 5 — Meetings and calendar integrations

- [ ] Meeting management, notes, action items
- [ ] Sprint ceremonies connected to existing standups
- [ ] Unified calendar architecture
- [ ] Google Calendar OAuth and API
- [ ] Microsoft Graph OAuth and API
- [ ] Google Meet and Microsoft Teams
- [ ] Availability and event synchronization
- [-] Mark external calendars operational only after real credential tests

## Phase 6 — Advanced planning and delivery

- [ ] Releases, milestones, dependencies
- [ ] Risks and decisions
- [ ] QA test management
- [ ] Cross-project roadmaps
- [ ] Capacity planning

## Phase 7 — Automation and analytics

- [ ] Project workflow builder and automation
- [ ] Dashboards and agile reports
- [ ] Saved filters and report builder

## Phase 8 — Enterprise readiness

- [ ] Security, permissions, audit, performance, accessibility
- [ ] Responsive layouts and browser workflows
- [ ] Integration reliability and production checks

## Preserve throughout

- [x] Unlimited issue hierarchy
- [x] Parent-child sprint inheritance and recursive synchronization
- [x] Project membership restrictions
- [x] Parent completion acknowledgement
- [x] Cross-project parent prohibition
- [x] Circular hierarchy prohibition
- [x] Story points kept separate from logged hours
- [x] Incomplete sprint work is not auto-completed
- [ ] Sprint capacity parent+child counting until an approved setting changes it
