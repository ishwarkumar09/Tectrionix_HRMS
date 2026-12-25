# Deployment, backup, and recovery

This document covers environment setup, production deploys, database migrations, and restore steps for Tectrionix HRMS.

## Environment variables

Required:

- `DATABASE_URL` — PostgreSQL connection string
- `BETTER_AUTH_SECRET` — at least 32 characters
- `BETTER_AUTH_URL` — public app URL used by Better Auth
- `NEXT_PUBLIC_APP_URL` — public browser URL
- `PORT` — HTTP port for `npm run start`. Default `3000`.

Development seed:

- `SEED_ADMIN_EMAIL`
- `SEED_ADMIN_PASSWORD` — at least 8 characters
- `SEED_ADMIN_NAME`

Optional scheduler:

- `CRON_SECRET` — at least 16 characters; required to call `POST /api/jobs/reminders`

Never put server secrets in `NEXT_PUBLIC_*` variables. Never commit `.env.local`.

## First deploy

1. Provision PostgreSQL 17 or newer.
2. Set the required environment variables in `.env` on the host, including `DATABASE_URL`. Production reads only `.env`.
3. Install dependencies with `npm ci`.
4. Apply migrations with `npm run db:migrate`. This creates the database named in `DATABASE_URL` if it does not exist yet, then creates the tables.
5. Seed the admin account with `npm run db:seed`.
6. Build with `npm run build`.
7. Start with `npm run start`. Set `PORT` in `.env` to choose the listen port. Production does not read `.env.local`.

Confirm these organization decisions before using attendance or leave data operationally: timezone, leave year, half-day policy, checkout with a running timer, and correction approvers. Defaults are listed in `PROJECT_SPEC.md` section 21.

## Health and headers

`GET /api/health` is public. It returns `{ ok, database, time }` and HTTP 503 when PostgreSQL is unreachable. Responses are not cached.

Application responses send `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, and a Content-Security-Policy. Production also sends HSTS.

Unauthenticated `/api/*` calls return JSON 401. Browser pages still redirect to `/login`.

## Logs

`npm run dev`, `npm run build`, and `npm run start` copy everything they print to `logs/app.log`, with a timestamp and an `INFO`, `WARN`, or `ERROR` level. Set `LOG_FILE` to use another path.

```bash
tail -f logs/app.log
grep -E " (WARN|ERROR) " logs/app.log
```

The file rotates at 10 MB and keeps five older files (`app.log.1` to `app.log.5`). Emails, passwords, tokens, invite links, and database parameters are redacted. Run one app process per log file, and start the app through the npm scripts: calling `next start` directly skips the file.

Next.js does not log successful requests in production. Use the reverse proxy's access log for those.

## Reminder job

Due-date and leave-approval reminders run when authenticated pages load. For a scheduled sweep, call:

```bash
curl -X POST "$NEXT_PUBLIC_APP_URL/api/jobs/reminders" \
  -H "Authorization: Bearer $CRON_SECRET"
```

Retries are safe because notifications use a per-user dedupe key. The same job also deletes expired sessions, audit rows older than the configured retention, and sanitized error events older than 90 days.

## Backup

Create a logical backup:

```bash
pg_dump --format=custom --file=tectrionix_hrms.dump "$DATABASE_URL"
```

Or run `npm run db:backup`. Store dumps outside the application host. Include the dump date in the filename.

After restore, run `npm run db:integrity` to confirm employee, leave-ledger, issue-parent, and open-attendance checks.

## Restore

1. Stop the application.
2. Restore into an empty database:

```bash
createdb tectrionix_hrms_restore
pg_restore --dbname=postgresql://USER@localhost:5432/tectrionix_hrms_restore tectrionix_hrms.dump
```

`npm run db:restore -- tectrionix_hrms.dump` restores into the database named by `DATABASE_URL`.

3. Point `DATABASE_URL` at the restored database.
4. Run `npm run db:migrate` to apply any migrations newer than the dump.
5. Start the application and sign in with an existing admin account.

## Migrations

- Generate SQL after schema changes with `npm run db:generate`.
- Apply pending files with `npm run db:migrate`.
- Do not edit applied migration files.
- Take a backup before migrating production.

## Production seed rules

`npm run db:seed` creates the admin account from environment variables. Do not reuse development passwords in production.

Never run `npm run db:seed:demo` in production. It refuses to run when `NODE_ENV` is `production` or `BETTER_AUTH_URL` is not a localhost URL.
