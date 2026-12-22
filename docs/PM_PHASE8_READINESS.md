# Phase 8 — Enterprise readiness

Closeout date: 22 Dec 2026

Phase 8 hardens the existing work platform for daily use: keyboard access, membership-scoped search, audit visibility, integrity checks, OAuth rate limits, remaining workflow hooks, and production verification. Google and Microsoft calendars stay fail-closed until real credentials and event tests succeed.

## 1. Features implemented

- Global keyboard shortcuts: `Q` search, `?` help, `G` then `B`/`S`/`P`, plus issue watch, assign, edit, and menu keys
- Shortcut help dialog listing the enterprise chords
- Command palette work commands for create issue, backlog, active sprint, planning, meetings, projects, messages, calendars, and roadmap
- Search hits for sprints, comments, documents, and project members, scoped to accessible projects
- Calendar OAuth start and callback routes rate-limited
- Project workflow triggers `work.logged`, `project.created`, and `project.status_changed` dispatched from domain actions
- Integrity checks for cross-project parents, self issue links, and duplicate active sprints
- Sidebar collapse preference applied after first paint so server and client markup match
- Capture-phase shortcut handling so `G` then `B` opens the backlog instead of the board

## 2. Existing features reused

- Better Auth sessions, role permissions, and project membership checks
- Existing command palette, global search, audit log page, and health endpoint
- Existing automation engine and `safeDispatchWorkflowTrigger`
- Existing calendar fail-closed configuration checks
- Existing security headers, CSP, and sensitive-request rate limiter
- Unlimited issue hierarchy, sprint inheritance, and parent-plus-child capacity counting

## 3. Routes added

- No new page routes
- Existing `/api/calendar/google/start`, `/api/calendar/google/callback`, `/api/calendar/microsoft/start`, and `/api/calendar/microsoft/callback` now rate-limit sensitive requests

## 4. Routes modified

- `/projects/[id]` and other authenticated pages mount global keyboard shortcuts
- `/calendars` continues to report Google and Microsoft as not operational without credentials
- `/settings/audit` remains limited to `audit.read`
- `/api/health` continues to report database status

## 5. Database migrations

- No new Phase 8 migration
- Integrity checks read existing issue, link, and sprint tables

## 6. Services added

- `src/lib/keyboard-shortcuts.ts`
- `src/components/layout/keyboard-shortcuts.tsx`
- Integrity queries in `src/db/queries/readiness.ts`
- Search expansion in `src/actions/search/global-search.ts`

## 7. Shared components added

- `KeyboardShortcuts` mounted from `AppShell`
- Command palette work commands
- Issue drawer `#issue-more-actions` target and watch-event listener

## 8. Permission changes

- Search remains membership-scoped; project administrators can search all unarchived projects
- Demo Lead can open DEMO and cannot open CORE
- Demo Lead cannot open audit logs
- Calendar OAuth start remains unauthorized without a session

## 9. Integration changes

- Google and Microsoft calendar credentials remain unset
- Unauthenticated OAuth start returns 401
- Calendar UI states that both integrations are not operational
- Tokens stay encrypted with the existing auth secret when credentials are later configured

## 10. Tests added

- `src/tests/readiness-pm.test.ts` covers shortcut catalog, project chords, and OAuth rate limiting
- `src/tests/automation.test.ts` expects `work.logged` and `project.created`

## 11. Test results

- `npm run typecheck` passed
- `npm run lint` passed
- `npm test` passed: 31 files, 194 tests
- `npm run build` passed: 154 routes
- `npm run db:integrity` passed, including cross-project parents, self links, and active sprint uniqueness
- `/api/health` returned 200 with database up

## 12. Browser workflows tested

- `?` opened keyboard shortcut help
- `Q` opened search with work commands
- Search found Sprint 1, CORE-9, and the CORE-1 threaded comment
- `G` then `B` opened the CORE backlog after the chord conflict fix
- Command palette `Open calendars` opened the fail-closed calendar page
- Audit logs listed live events including `issue.created` and `workflow.dispatched`
- Mobile viewport showed stacked filters, issue cards, and a working navigation drawer
- Demo Lead was denied CORE, allowed DEMO, denied audit, found DEMO-3, and did not find CORE-9
- Super Admin session was restored
- Sprint 1 remained ACTIVE with committedPoints 13; Sprint 2 remained PLANNED; CORE-1 through CORE-9 remained

## 13. Known limitations

- Scheduled due-date, overdue, and release-approaching jobs are not running
- Cycle time remains an approximation from createdAt to updatedAt
- Structured filters only; no JQL parser
- Dashboard widgets are not drag-resized
- Recurring meetings are stored only
- No provider webhooks or delta sync
- Chat remains refresh-based
- Google and Microsoft calendars remain unconfigured and are not operational
- Cursor browser inspection can inject `data-cursor-ref` before hydration and show a Next.js overlay that is not an application markup bug

## 14. Outstanding decisions

- Sprint capacity still uses the historical parent-plus-child sum until an approved setting change
- External calendar integrations stay fail-closed until real OAuth and event workflows are tested
- Incomplete sprint work is not auto-completed

## 15. Next phase plan

Phases 0–8 of the project-management initiative are complete. Remaining work is operational: configure Google or Microsoft credentials only when a real OAuth and event test can be run, and keep hierarchy, membership, and capacity rules unchanged unless a product decision changes them.
