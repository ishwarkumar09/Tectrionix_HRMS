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

3. Install dependencies, migrate, and seed. `npm run db:migrate` creates the `tectrionix_hrms` database if it does not exist yet:

```powershell
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

On Ubuntu, the same commands apply after PostgreSQL is running and `DATABASE_URL` is set:

```bash
npm install
npm run db:migrate
npm run db:seed
```

4. Open [http://localhost:3000](http://localhost:3000) and sign in as `ishwar.tectrionix@gmail.com`.

To run on another port, set `PORT` and keep `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` on the same port. Local `npm run dev` reads `.env.local`, then `.env`. Production `npm run build` and `npm run start` read only `.env`.

## Database commands

Run these from the project root after `DATABASE_URL` is set in `.env.local`.

```powershell
# Create a new migration after schema changes
npm run db:generate

# Apply pending migrations
npm run db:migrate

# Seed roles, permissions, organization settings, and the admin account
npm run db:seed
```

`npm run db:seed` is safe to re-run. It skips records that already exist, but resets the admin's name and password to the `SEED_ADMIN_*` values.

For local development, `npm run db:seed:demo` adds demo employees, a `DEMO` project with sprints and issues, and sample attendance and leave. Run it after `db:seed`. It skips demo data that already exists and only runs when `BETTER_AUTH_URL` points to localhost. Set `SEED_DEMO_PASSWORD` to choose the demo users' password; otherwise a random one is printed once.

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
- `npm run db:seed` — seed roles, permissions, organization settings, and the admin account
- `npm run db:seed:demo` — add demo data for local development
- `npm run build` — production build

## Logs

All app output, including warnings and errors, is saved to `logs/app.log` locally and on the server. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#logs) for details.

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
