# Tectrionix Projects

Internal project and sprint planning system for issues, backlog, sprint planning, boards, standup, and capacity.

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

# Seed roles, permissions, organization settings, and the initial admin
npm run db:seed
```

`npm run db:seed` is safe to re-run. It skips records that already exist.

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
- `npm run db:seed` — seed roles, permissions, organization settings, and the initial admin
- `npm run build` — production build

## Email notifications

Ticket updates and stage changes email the assignee, reporter, and watchers. Open **Notifications** to turn email on or off and to see the outbox.

To deliver mail, set these in `.env.local`:

```env
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=noreply@example.com
SMTP_SECURE=false
```

If SMTP is not configured, emails are still created and shown as Saved.

Never commit `.env.local` or production credentials.
