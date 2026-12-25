import path from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { loadAppEnv } from "./load-env";

loadAppEnv();

const projectRoot = path.resolve(__dirname, "..");
const migrationsTable = "__drizzle_migrations";

function errorMessage(error: unknown) {
  if (!(error instanceof Error)) {
    return String(error);
  }

  const parts = [error.message];
  let cause: unknown = error.cause;
  while (cause) {
    if (cause instanceof Error) {
      parts.push(cause.message);
      cause = cause.cause;
      continue;
    }
    parts.push(String(cause));
    break;
  }
  return parts.join("\n");
}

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
      and table_name <> ${migrationsTable}
  `;
  return Number(rows[0]?.count ?? 0);
}

async function applyMigrations(
  sql: ReturnType<typeof postgres>,
  migrationsSchema: "drizzle" | "public",
) {
  const db = drizzle(sql);
  await migrate(db, {
    migrationsFolder: path.join(projectRoot, "drizzle"),
    migrationsSchema,
    migrationsTable,
  });
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to run migrations.");
  }

  const sql = postgres(databaseUrl, { max: 1 });

  try {
    const access = await sql<
      {
        current_user: string;
        current_database: string;
        can_create: boolean;
      }[]
    >`
      select
        current_user,
        current_database(),
        has_database_privilege(current_user, current_database(), 'CREATE') as can_create
    `;
    const session = access[0];
    console.log(
      `Migrating database ${session?.current_database} as ${session?.current_user}.`,
    );
    if (!session?.can_create) {
      throw new Error(
        `Database user ${session?.current_user} cannot create objects in ${session?.current_database}.`,
      );
    }

    try {
      await applyMigrations(sql, "drizzle");
    } catch (error) {
      console.error(errorMessage(error));
      console.log("Retrying migrations with the public schema journal.");
      await applyMigrations(sql, "public");
    }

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
      await sql`drop table if exists public.__drizzle_migrations`;
      await applyMigrations(sql, "public");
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
  console.error(errorMessage(error));
  process.exit(1);
});
