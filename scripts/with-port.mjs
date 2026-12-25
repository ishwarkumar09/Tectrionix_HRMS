import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { loadAppEnv } from "./load-env.mjs";
import { createLogFile } from "./log-file.mjs";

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

const log = createLogFile();
console.log(`Writing logs to ${log.file}`);
log.write("INFO", `--- next ${mode} starting ---`);

// Output is piped so it can be copied to the log file. Next.js would drop its
// colors on a pipe, so they are forced back on for interactive terminals.
const env = { ...process.env };
if (process.stdout.isTTY && !env.NO_COLOR && !env.FORCE_COLOR) {
  env.FORCE_COLOR = "1";
}

const child = spawn(process.execPath, args, {
  stdio: ["inherit", "pipe", "pipe"],
  env,
});

for (const name of ["stdout", "stderr"]) {
  const lines = log.capture(name);
  child[name].on("data", (chunk) => {
    process[name].write(chunk);
    lines.push(chunk);
  });
  child[name].on("end", () => lines.end());
}

// Stay alive until Next.js has stopped so its last lines are logged. Ctrl+C in
// a terminal already reaches the child, so only other signals are forwarded.
function onSignal(signal) {
  if (signal === "SIGTERM" || !process.stdin.isTTY) {
    child.kill(signal);
  }
}
process.on("SIGINT", onSignal);
process.on("SIGTERM", onSignal);

child.on("error", (error) => {
  log.write("ERROR", `Unable to start Next.js: ${error.message}`);
  console.error(error);
  process.exit(1);
});

child.on("close", (code, signal) => {
  // 130 and 143 are the exit codes for a normal Ctrl+C or SIGTERM stop.
  const failed = signal
    ? signal !== "SIGINT" && signal !== "SIGTERM"
    : ![0, 130, 143].includes(code);
  log.write(
    failed ? "ERROR" : "INFO",
    `--- next ${mode} stopped (${signal ? `signal ${signal}` : `exit code ${code}`}) ---`,
  );
  if (signal) {
    process.off("SIGINT", onSignal);
    process.off("SIGTERM", onSignal);
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});
