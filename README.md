# Tectrionix HRMS

Internal company work management platform for people, attendance, leave, projects, and time tracking.

This repository implements `PROJECT_SPEC.md` through notifications, reports, hardening, and development demo seed data. Completed work includes foundation, authentication, the application shell, HRMS employee records, attendance, leave management, project/issue management, backlog/sprint planning, the active sprint board with standup, task time tracking, in-app notifications, and role-scoped reports.

## Requirements

- Node.js 24+
- PostgreSQL 17+
- npm

## Setup

1. Copy `.env.example` to `.env.local` and fill in real values.
2. Set `DATABASE_URL` to your local PostgreSQL instance. If the password contains `@`, encode it as `%40`.

```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5434/tectrionix_hrms
```

3. Create the database:

```powershell
$env:PGPASSWORD = "YOUR_PASSWORD"
psql -h localhost -p 5434 -U postgres -d postgres -c "CREATE DATABASE tectrionix_hrms;"
```

4. Install dependencies, migrate, and seed:

```powershell
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

5. Open [http://localhost:3000](http://localhost:3000) and sign in with the seeded admin account from `.env.local`.

## Database commands

Run these from the project root after `DATABASE_URL` is set in `.env.local`.

```powershell
# Create a new migration after schema changes
npm run db:generate

# Apply pending migrations
npm run db:migrate

# Seed roles, permissions, organization settings, the initial admin, attendance policy, leave types, holidays, and development demo data
npm run db:seed
```

`npm run db:seed` is safe to re-run. It skips records that already exist. Demo users and sample attendance/leave records are created only outside production. See `docs/DEPLOYMENT.md` for environment variables, backup, restore, and migration steps.

Metric definitions for reports live in `src/lib/report-metrics.ts`.

To confirm the database is reachable:

```powershell
$env:PGPASSWORD = "YOUR_PASSWORD"
psql -h localhost -p 5434 -U postgres -d tectrionix_hrms -c "\dt"
```

## Scripts

- `npm run dev` — start the app
- `npm run typecheck` — TypeScript check
- `npm run lint` — ESLint
- `npm test` — unit tests
- `npm run db:generate` — generate a Drizzle migration
- `npm run db:migrate` — apply migrations
- `npm run db:seed` — seed roles, permissions, organization settings, the initial admin, attendance policy, leave types, holidays, and development demo data
- `npm run build` — production build

Never commit `.env.local` or production credentials.
