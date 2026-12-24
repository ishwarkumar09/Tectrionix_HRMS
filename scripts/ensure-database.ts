import { config } from "dotenv";
import postgres from "postgres";

config({ path: ".env.local" });
config({ path: ".env" });

function databaseNameFromUrl(databaseUrl: string) {
  const parsed = new URL(databaseUrl);
  const name = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
  if (!name) {
    throw new Error("DATABASE_URL must include a database name.");
  }
  return name;
}

function adminUrl(databaseUrl: string) {
  const parsed = new URL(databaseUrl);
  parsed.pathname = "/postgres";
  return parsed.toString();
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required.");
  }

  const databaseName = databaseNameFromUrl(databaseUrl);
  const sql = postgres(adminUrl(databaseUrl), { max: 1 });

  try {
    const existing = await sql<{ exists: boolean }[]>`
      select exists(
        select 1 from pg_database where datname = ${databaseName}
      ) as exists
    `;
    if (existing[0]?.exists) {
      console.log(`Database ${databaseName} is ready.`);
      return;
    }

    await sql.unsafe(`create database "${databaseName.replaceAll('"', '""')}"`);
    console.log(`Created database ${databaseName}.`);
  } finally {
    await sql.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
