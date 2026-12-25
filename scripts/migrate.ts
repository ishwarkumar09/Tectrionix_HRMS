import path from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { loadAppEnv } from "./load-env";

loadAppEnv();

const projectRoot = path.resolve(__dirname, "..");

async function permissionsTableExists(sql: ReturnType<typeof postgres>) {
  const rows = await sql<{ permissions: string | null }[]>`
    select to_regclass('public.permissions') as permissions
  `;
  return Boolean(rows[0]?.permissions);
}

async function publicTableCount(sql: ReturnType<typeof postgres>) {
  const rows = await sql<{ count: string }[]>`
    select count(*)::text as count
    from information_schema.tables
    where table_schema = 'public'
      and table_type = 'BASE TABLE'
  `;
  return Number(rows[0]?.count ?? 0);
}

async function applyMigrations(sql: ReturnType<typeof postgres>) {
  const db = drizzle(sql);
  await migrate(db, {
    migrationsFolder: path.join(projectRoot, "drizzle"),
  });
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to run migrations.");
  }

  const sql = postgres(databaseUrl, { max: 1 });

  try {
    await applyMigrations(sql);

    if (await permissionsTableExists(sql)) {
      console.log("Migrations applied. Database tables are ready.");
      return;
    }

    const tableCount = await publicTableCount(sql);
    if (tableCount === 0) {
      console.log(
        "Migration journal is ahead of an empty schema. Reapplying migrations.",
      );
      await sql`drop schema if exists drizzle cascade`;
      await applyMigrations(sql);
    }

    if (!(await permissionsTableExists(sql))) {
      throw new Error(
        "Migrations finished, but the permissions table is still missing.",
      );
    }

    console.log("Migrations applied. Database tables are ready.");
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
