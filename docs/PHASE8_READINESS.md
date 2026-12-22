# Phase 8 — Enterprise readiness

Date: 22 Dec 2026  
Status: complete for the Phase 8 scope defined in `docs/PHASE0_AUDIT.md` and `docs/IMPLEMENTATION_CHECKLIST.md`.  
This is the final planned phase.

This phase hardens security, privacy, accessibility, mobile layout, database integrity, backup, monitoring, and production documentation. It reuses existing authentication, RBAC, audit logs, private file storage, rate limiting, and organization settings. Business rules from earlier phases are unchanged.

## 1. Features implemented and reused

Reused without replacing:

- Better Auth sessions, server-side permission checks, and field-level employee ACL
- Existing `audit_logs` table, including actor, action, entity, entity id, timestamp, and change metadata
- Private document and attachment download routes with authorization
- Login, reminder, and export rate limits
- Organization timezone and date formatting
- Existing backup and restore notes in `docs/DEPLOYMENT.md`

Implemented in this phase:

- Public `GET /api/health` with a database ping and no-store caching
- Unauthenticated `/api/*` responses return JSON 401 instead of a login HTML redirect
- Security headers and Content-Security-Policy on application responses
- Audit IP capture from forwarded request headers
- Export and download audit events for reports, attendance, time tracking, analytics, and private files
- Rate limits on remaining export and download routes
- Sanitized application error recording in `app_error_events`
- Session list and revoke for the signed-in user and for administrators
- Audit log search with pagination, desktop table, and mobile cards
- System status page with integrity checks, retention settings, and recent sanitized errors
- Configurable audit and document retention days
- Retention cleanup for expired sessions, aged audit rows, and error events older than 90 days
- Skip-to-content link, stronger focus rings, and a dedicated not-found page
- Mobile card layouts for shared data tables and the weekly roster
- Backup, restore, and integrity scripts

## 2. Database changes

Migration: `drizzle/0018_naive_war_machine.sql`

- `organization_settings.audit_retention_days` default 2555
- `organization_settings.document_retention_days` default 2555
- New table `app_error_events` with `digest`, sanitized `message`, `path`, and `created_at`

No existing tables were dropped. Document files are not auto-deleted; document retention is stored as policy.

## 3. Routes added

| Route | Access |
| --- | --- |
| `/api/health` | Public |
| `/account/sessions` | Signed-in user |
| `/settings/audit` | `audit.read` |
| `/settings/sessions` | `users.read` or `settings.manage` |
| `/settings/system` | `settings.manage` or `audit.read` |

## 4. Permissions

- Employees can review and revoke their own sessions, except the current session. Sign out ends the current session.
- HR can read audit logs, list sessions, and open system status.
- Organization settings, including retention days, remain limited to `settings.manage`.
- Session tokens are never displayed.
- Error events store sanitized messages only. Passwords, tokens, emails, and long account numbers are redacted.

## 5. Security and privacy

- Server-side authorization remains on pages, actions, and file routes.
- Private downloads stay behind session checks, record-level access, rate limits, and audit events.
- Audit rows capture request IP when the header is present.
- CSP allows self-hosted scripts and styles. `'unsafe-eval'` is limited to non-production.
- Production responses include HSTS.
- Health responses expose only database reachability and a timestamp.

## 6. Accessibility, browser, and mobile

- Keyboard users can skip to `#main-content`.
- Focus rings are visible.
- Reduced-motion rules remain in `globals.css`.
- Shared tables render stacked cards below the `md` breakpoint.
- The weekly roster uses the same card pattern on small screens.
- Dialogs keep Escape and focus trapping from earlier phases.

## 7. Operations

```bash
curl -sS "$NEXT_PUBLIC_APP_URL/api/health"
npm run db:integrity
npm run db:backup
```

Restore with `npm run db:restore -- path/to/backup.dump` after pointing `DATABASE_URL` at the target database. Take a backup before migrating production.

The reminders job at `POST /api/jobs/reminders` now also runs retention cleanup.

## 8. Tests

- `src/tests/readiness.test.ts` covers log sanitizing, CSP, retention validation, HR/employee navigation, and rate limiting.
- Existing phase tests remain in place.
- Closeout verification: typecheck, lint, 24 test files / 155 tests, production build with 129 routes, health/401/header checks, integrity script, and browser checks for HR, employee, and administrator roles.

## 9. Remaining limitations

- Forgot-password remains a stub.
- Offer email remains disabled.
- Approved overtime remains unpaid.
- Document retention is a stored policy; files stay until an administrator archives or replaces them.
- Rate limiting is in-process and resets when the Node process restarts.
- Backup scripts require `pg_dump` and `pg_restore` on the host.
- Earlier product decisions listed in Phase 7 remain open.

## 10. Technical debt

- Audit search matches action, entity type, and entity id. It does not full-text search change metadata.
- System status lists the latest sanitized errors; it is not a full APM product.
- CSP still allows `'unsafe-inline'` because the theme bootstrap script is inline.
