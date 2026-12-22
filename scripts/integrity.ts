import { config } from "dotenv";

config({ path: ".env.local" });
config({ path: ".env" });

async function main() {
  const { pingDatabase, runIntegrityChecks } = await import("../src/db/queries/readiness");
  await pingDatabase();
  const checks = await runIntegrityChecks();
  for (const check of checks) {
    console.log(`${check.ok ? "PASS" : "FAIL"} ${check.label}: ${check.detail}`);
  }
  if (checks.some((check) => !check.ok)) {
    process.exitCode = 1;
  }
  process.exit(process.exitCode ?? 0);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Integrity check failed.");
  process.exit(1);
});
