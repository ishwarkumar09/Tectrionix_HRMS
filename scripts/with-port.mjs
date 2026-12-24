import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) {
    return;
  }

  for (const rawLine of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }

    const separator = line.indexOf("=");
    if (separator === -1) {
      continue;
    }

    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvFile(".env.local");
loadEnvFile(".env");

const mode = process.argv[2];
if (mode !== "dev" && mode !== "start") {
  console.error("Usage: node scripts/with-port.mjs <dev|start>");
  process.exit(1);
}

const extraArgs = process.argv.slice(3);
const hasPortFlag = extraArgs.some(
  (arg, index) =>
    arg === "-p" ||
    arg === "--port" ||
    arg.startsWith("--port=") ||
    extraArgs[index - 1] === "-p" ||
    extraArgs[index - 1] === "--port",
);

const port = process.env.PORT || "3000";
const args = [require.resolve("next/dist/bin/next"), mode];
if (!hasPortFlag) {
  args.push("-p", port);
}
args.push(...extraArgs);

console.log(`Starting Next.js on port ${hasPortFlag ? "from CLI" : port}`);

const child = spawn(process.execPath, args, {
  stdio: "inherit",
  env: process.env,
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});
