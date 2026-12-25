import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { loadAppEnv } from "./load-env.mjs";

const require = createRequire(import.meta.url);
const mode = process.argv[2];

if (mode !== "dev" && mode !== "start" && mode !== "build") {
  console.error("Usage: node scripts/with-port.mjs <dev|start|build>");
  process.exit(1);
}

const production = mode === "start" || mode === "build";
if (production && !process.env.NODE_ENV) {
  process.env.NODE_ENV = "production";
}

loadAppEnv({ production });

const extraArgs = process.argv.slice(3);
const nextBin = require.resolve("next/dist/bin/next");
const args = [nextBin, mode];

if (mode !== "build") {
  const hasPortFlag = extraArgs.some(
    (arg, index) =>
      arg === "-p" ||
      arg === "--port" ||
      arg.startsWith("--port=") ||
      extraArgs[index - 1] === "-p" ||
      extraArgs[index - 1] === "--port",
  );
  const port = process.env.PORT || "3000";
  if (!hasPortFlag) {
    args.push("-p", port);
  }
  console.log(`Starting Next.js on port ${hasPortFlag ? "from CLI" : port}`);
}

args.push(...extraArgs);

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
