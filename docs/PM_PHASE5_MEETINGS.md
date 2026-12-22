# Phase 5 — Meetings and calendar integrations

Closeout date: 22 Dec 2026

Phase 5 adds project meetings, notes, action items, sprint ceremony shortcuts, an internal calendar, and provider-independent Google and Microsoft calendar services. External calendars are implemented behind fail-closed OAuth and are not marked operational.

## 1. Features implemented

- Project meeting list, create, edit, complete, and cancel
- Meeting types, timezone-aware start and end times, attendees, and RSVP
- Availability preview that reports Available, Busy, or Unknown
- Unknown availability is never treated as free
- Meeting notes for discussion, decisions, and blockers
- Action items with owner and due date
- Action-item conversion to a project issue without creating a second issue on repeat conversion
- Linked issues on the meeting
- Sprint planning, review, and retrospective shortcuts from planning
- Standup scheduling shortcut that reuses the existing standup page
- Sprint review agenda prepared from live completed and incomplete sprint issues
- Retrospective agenda template
- Meetings on the project calendar view
- Calendar connection page
- Encrypted server-side calendar tokens
- Google and Microsoft OAuth start, callback, token refresh, event create/update/cancel, and free/busy calls
- Google Meet and Teams conference request only after organizer confirmation
- Internal meeting write succeeds even if later external sync fails, with retry

## 2. Existing features reused

- Project membership and role matrix
- Existing standup board view
- Sprint records and sprint issue queries
- Issue creation counter, workflow statuses, and sprint inheritance for converted action items
- In-app notifications and activity logs
- Organization timezone

## 3. Routes added

- `/projects/[id]/meetings`
- `/projects/[id]/meetings/new`
- `/projects/[id]/meetings/[meetingId]`
- `/calendars`
- `/api/calendar/google/start`
- `/api/calendar/google/callback`
- `/api/calendar/microsoft/start`
- `/api/calendar/microsoft/callback`

## 4. Routes modified

- `/projects/[id]/views` calendar now includes meetings
- `/projects/[id]/standup` adds Schedule standup
- `/projects/[id]/planning` adds planning, review, and retrospective scheduling
- Project section navigation includes Meetings
- Work Management navigation includes Calendars
- Global search includes permission-aware meetings

## 5. Database migrations

- `drizzle/0023_lively_doctor_doom.sql`
- Tables: `meetings`, `meeting_attendees`, `meeting_notes`, `meeting_action_items`, `meeting_issues`, `calendar_connections`, `calendar_event_mappings`

## 6. Services added

- `src/services/calendar/types.ts`
- `src/services/calendar/internal.ts`
- `src/services/calendar/google.ts`
- `src/services/calendar/microsoft.ts`
- `src/services/calendar/registry.ts`
- `src/services/calendar/connections.ts`
- `src/services/calendar/sync.ts`
- `src/services/calendar/availability.ts`

## 7. Shared components added

- `src/components/meetings/meeting-forms.tsx`

## 8. Permission changes

- Added `manageMeetings` to the project role matrix
- Contributors can schedule meetings
- Viewers and stakeholders can view meetings and RSVP when invited
- Server actions enforce membership and meeting permissions

## 9. Integration changes

- Optional env vars: `GOOGLE_CALENDAR_CLIENT_ID`, `GOOGLE_CALENDAR_CLIENT_SECRET`, `MICROSOFT_CALENDAR_CLIENT_ID`, `MICROSOFT_CALENDAR_CLIENT_SECRET`, `MICROSOFT_CALENDAR_TENANT_ID`
- Tokens are encrypted with AES-256-GCM using the existing auth secret
- Tokens are never sent to the browser
- Google and Microsoft remain unconfigured in this environment

## 10. Tests added

- `src/tests/meetings.test.ts`
- Navigation test updated for Calendars

## 11. Test results

- `npm run typecheck` passed
- `npm run lint` passed
- `npm test` passed: 29 files, 183 tests
- `npm run build` passed: 145 routes, including meetings and calendar OAuth routes

## 12. Browser workflows tested

- CORE meetings list and Meetings navigation
- Created `CORE sprint planning sync` for Sprint 2 on the internal calendar
- Availability preview showed Super Admin as Available
- Saved discussion, decisions, and blockers
- Added action item `Unblock CORE-3 before Sprint 2` and converted it to CORE-7
- Rescheduled the meeting end time from 11:00 to 11:30 Asia/Kolkata
- Calendar day view for 23 Dec 2026 showed the meeting
- `/calendars` reported Google and Microsoft as not configured
- Authenticated Google and Microsoft start routes returned credentials-not-configured errors
- Standup still uses Sprint 1 and now links to standup scheduling
- Sprint 2 planning shows ceremony scheduling links
- Sprint review form prepared completed CORE-4 and incomplete CORE-5, CORE-1, CORE-3, CORE-2
- Sprint 1 was left active

## 13. Known limitations

- Google Calendar, Google Meet, Microsoft Outlook, and Teams are not operational until real OAuth credentials and event workflows are tested
- Recurring meetings are stored as a field only; the app does not auto-create recurring external events
- Provider webhooks, delta sync, and background reconciliation are not running yet
- Meeting file attachments reuse the later documents work rather than a separate meeting-file store
- Direct messages and chat remain refresh-based from Phase 4
- AppShell hydration overlay remains a known inspector artifact

## 14. Outstanding decisions

- Google and Microsoft credentials are still absent
- External calendar updates must not change sprint dates, deadlines, or issue ownership
- Unknown availability stays unknown

## 15. Next phase plan

Phase 6: releases, milestones, richer dependency planning, risks, decisions, QA test management, cross-project roadmaps, and capacity planning.
