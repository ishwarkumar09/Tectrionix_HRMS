# Phase 2 — Workforce operations

Date: 22 Dec 2026  
Status: complete for the Phase 2 scope defined in `docs/PHASE0_AUDIT.md` and `docs/IMPLEMENTATION_CHECKLIST.md`.  
Later phases are not started.

This phase extends the existing attendance, leave, and time-tracking model. It does not replace the leave ledger, attendance records, issue time entries, or the separation between attendance minutes and task time.

## 1. Features implemented and reused

Reused without replacing:

- Attendance check-in, breaks, check-out, corrections, policies, and reports
- Leave types, policies, balances, ledger, approvals, calendar, and holidays
- Issue timers and manual time entries
- Existing RBAC roles, server-side permission checks, audit logging, and organization date/timezone formatting
- Black-and-white UI, grouped tables, and existing form patterns
- Checkout remains blocked while a task timer is running

Implemented in this phase:

- Attendance policy expansion: overtime, flexible schedule, overnight hours, correction approval levels, correction attachments, and optional IP allowlists
- Work mode on check-in: Office, Remote, Work from home, On duty
- Shift catalog, employee or department assignments, and date-level roster overrides
- Shift swap requests with manager or HR review
- Overtime minutes on attendance recompute, plus a separate overtime request workflow
- Leave policy expansion: notice days, max duration, sandwich counting, probation restriction, attachments, and two-level approval
- Leave blackout dates and HR balance adjustments
- Holiday office scope for location holidays
- Carry-forward opening balance when a new leave year is created
- Weekly timesheet submit and approve over existing `time_entries`
- Billable flag on manual time, and timesheet lock on submitted entries
- Private leave and correction attachments with authenticated download

Deferred by design:

- Geofence and biometric attendance
- Payroll treatment of approved overtime
- Multi-organization tenancy
- Hiring, payroll, and performance pages

## 2. Routes

New:

- `/attendance/shifts` — shift catalog, assignments, and today’s resolved shift
- `/attendance/roster` — weekly roster grid and roster-day records
- `/attendance/shift-requests` — swap request and review
- `/attendance/overtime` — overtime request and review
- `/leave/holidays` — employee-visible holiday list
- `/timesheets` — weekly task-time submit and approve
- `/api/workforce-attachments/[kind]/[id]` — authenticated leave or correction attachment download

Modified:

- `/` and `/attendance/my-attendance` — work mode, resolved shift, and overtime display
- `/attendance/policies` — overtime, flexible, overnight, correction, and IP fields
- `/attendance/corrections` — attachment and Pending HR review
- `/leave/my-requests` — sandwich preview and optional attachment
- `/leave/team-requests` — Pending HR review
- `/leave/policies` — notice, sandwich, approvals, office holidays, blackouts, and balance adjustment
- `/time-tracking` — billable flag and timesheet lock

Existing project, issue, report, settings, and notification routes remain.

## 3. Database

Migration: `drizzle/0011_phase2_workforce.sql`

New tables:

- `shifts`
- `shift_assignments`
- `shift_roster_days`
- `shift_swap_requests`
- `overtime_requests`
- `timesheets`
- `leave_blackout_dates`

Extended:

- `attendance_policies` overtime, flexible, overnight, correction, attachment, and IP fields
- `attendance_records.overtime_minutes`, `shift_id`, `work_mode`
- `attendance_correction_requests.approval_stage` and attachment columns
- `leave_policies` notice, duration, sandwich, probation, attachment, and approval levels
- `leave_requests.approval_stage` and attachment columns
- `holidays.office_id`
- `time_entries.billable` and `timesheet_id`

The migration also inserts the new permission keys and seeds the General shift `GEN` for 09:30–18:30.

Schema now contains 55 tables. Existing leave ledger, attendance, project, and issue tables were not replaced.

## 4. Services, actions, and storage

- `src/services/shifts/resolve.ts` — roster day, then employee assignment, then department assignment
- `src/services/attendance/recompute.ts` — shift overlay and overtime minutes
- `src/services/leave/balances.ts` — carry-forward opening balance and `CARRY_FORWARD` ledger row
- `src/lib/shift-resolution.ts` — assignment covering, overlap, and week period
- `src/lib/ip-allowlist.ts` — optional IPv4 CIDR matching; an empty list allows every address
- `src/lib/document-storage.ts` — private workforce attachments under `storage/private/workforce-attachments`
- `src/actions/workforce/shifts.ts`, `overtime.ts`, and `timesheets.ts`
- `src/actions/leave/adjustments.ts` — balance adjustment and blackout create/delete

Shift resolution overlays start, end, and week-offs onto the attendance policy for late, early leave, and week-off calculation. Changing a shift does not rewrite existing attendance or approved leave.

Overnight work keeps the check-in local date as the work date. Early-leave calculation is overnight-aware.

Timesheet submit locks completed entries in the period. Reject unlocks them. Attendance minutes are never copied into a timesheet.

Leave sandwich policy counts intervening week-offs and holidays. Balance deduction still happens only on final approval. Default approval remains one level, which preserves the previous manager-or-HR behavior. Level 2 is manager, then HR (`PENDING_HR`).

## 5. Permissions

New keys:

- `shifts.read_self`
- `shifts.read_team`
- `shifts.manage`
- `shifts.approve`
- `overtime.approve`
- `timesheets.approve`
- `leave.adjust`

Role mapping in the catalog:

- Super Admin, Admin, HR: all new keys
- Manager: `shifts.read_self`, `shifts.read_team`, `shifts.approve`, `overtime.approve`, `timesheets.approve`
- Team Lead: `shifts.read_self`, `shifts.read_team`, `shifts.approve`, `timesheets.approve`
- Employee and Viewer: `shifts.read_self`

The Phase 2 migration also granted Team Lead `overtime.approve` in the database. The catalog was left unchanged, so a later catalog sync would remove that extra grant.

Authorization remains server-side. Navigation hiding is not treated as access control.

## 6. UI

Self-service:

- Employees can see today’s shift, request a swap, request overtime after recorded minutes, apply leave with duration preview, and submit a weekly timesheet
- Work mode is selected on the attendance widget. The compact header check-in still records Office
- Submitted timesheet entries show as locked and cannot be edited

Manager:

- Team roster, swap review, overtime review, and timesheet review within team scope
- No shift catalog administration and no leave or attendance policy administration

HR and administrators:

- Create and assign shifts, save roster days, configure overtime and leave rules, add blackouts, and adjust balances
- Review Pending HR leave and correction requests when two-level approval is enabled

Empty, loading, validation, and access-denied states follow the existing page patterns. Dates use the organization date format.

## 7. Tests and verification

Automated:

- `npm run typecheck` — passed
- `npm run lint` — passed
- `npm test` — 18 files, 126 tests, passed
- `npm run build` — passed, including `/attendance/shifts`, `/attendance/roster`, `/attendance/shift-requests`, `/attendance/overtime`, `/leave/holidays`, `/timesheets`, and `/api/workforce-attachments/[kind]/[id]`

`src/tests/workforce.test.ts` covers sandwich duration, carry-forward cap, overtime thresholds, IP allowlist, shift assignment precedence, overnight overlap, timesheet lock, and workforce navigation.

Browser workflows verified on localhost:

- Demo HR: work-mode check-in as Work from home with shift `GEN` stored on the attendance record; shift assignment; roster day for Priya Shah; overtime enabled on Standard Day; unpaid-leave blackout for 31 Dec 2026; leave policy, holiday, overtime, timesheet, and shift-request pages
- Priya Shah: today’s General shift from roster; swap request; overtime request rejected because no overtime minutes were recorded; empty timesheet rejected; 45 minutes of billable task time logged and submitted; submitted entry locked; leave duration preview of 2 days for 24–28 Dec with sandwich off; unpaid leave on 31 Dec rejected by blackout; leave and attendance policy pages denied
- Demo Manager: approved Priya’s swap and timesheet; team roster visible; shift create and leave policy administration denied
- Super Admin: created overnight Night shift `NIGHT` 22:00–06:00; leave policy admin including adjust and blackout; attendance policies showing overtime on; timesheets including Priya’s approved sheet; DEMO project board still loads

Not claimed as browser-tested in this closeout:

- Two-level leave or correction approval
- Leave or correction attachment upload and download
- Overtime request after recorded overtime minutes
- IP allowlist rejection
- Carry-forward on a newly created leave year
- Sandwich policy enabled on a live leave request
- Team Lead overtime review
- Mobile viewport pass
- Production deployment

## 8. Outstanding issues and limitations

- Compact header check-in still sends Office; work mode is chosen on the attendance page widget
- IP allowlisting is optional and was left empty, so every address is allowed
- Geofence and biometric attendance are not operational
- Approved overtime is recorded for review and is not paid in this phase
- Document storage remains local private filesystem storage
- Forgot-password remains a stub
- Team Lead `overtime.approve` exists in the migrated database and is absent from the catalog
- Cursor’s `data-cursor-ref` hydration overlay on the app shell is an inspector artifact, not an application regression
- Earlier product decisions remain open: sprint capacity parent+child counting, cookie-cache duration, overdue KPI destination, attendance percent, employees-on-leave KPI, HR project visibility, Team Lead leave reminders, seeded approved-leave side effects

## 9. Technical debt

- Shift administration uses create, assign, and deactivate rather than full edit forms
- Roster is a weekly grid plus a record table, not a drag-and-drop planner
- Timesheet review is weekly and does not yet include a dedicated reject-and-resubmit history view
- Leave balance adjustment writes a ledger row and does not yet include a separate approval step
- Holiday office matching depends on the employee office assignment

Phase 3 hiring and lifecycle should start only after this Phase 2 closeout is accepted.
