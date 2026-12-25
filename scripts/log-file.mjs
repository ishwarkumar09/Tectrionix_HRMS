import { appendFileSync, existsSync, mkdirSync, renameSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { StringDecoder } from "node:string_decoder";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const DEFAULT_MAX_BYTES = 10 * 1024 * 1024;
const DEFAULT_KEEP = 5;

const ANSI_PATTERN = /\u001b\[[0-9;?]*[A-Za-z]/g;

export function resolveLogFile() {
  return path.resolve(projectRoot, process.env.LOG_FILE || "logs/app.log");
}

/** Removes values that must not be kept on disk. */
export function redactLogLine(line) {
  return line
    .replace(/(\/invite\/|%2Finvite%2F)[^\s/?"'&)]+/gi, "$1[redacted]")
    .replace(/\b([a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi, "$1[redacted]@")
    .replace(/\bBearer\s+[^\s"',]+/gi, "Bearer [redacted]")
    .replace(
      /((?:password|passwd|secret|token|authorization|cookie|api[_-]?key)["']?\s*[:=]\s*)(?!Bearer \[redacted\])("[^"]*"|'[^']*'|[^\s,;&}]+)/gi,
      "$1[redacted]",
    )
    // Database errors print the bound values, which can hold personal data.
    .replace(/^(\s*params:).*$/i, "$1 [redacted]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/gi, "[redacted-email]");
}

export function detectLogLevel(line, stream, previousLevel) {
  const request = /^\s*(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+\S+\s+(\d{3})\b/.exec(line);
  if (request) {
    const status = Number(request[1]);
    return status >= 500 ? "ERROR" : status >= 400 ? "WARN" : "INFO";
  }
  // Stack traces and code frames belong to the message above them. This comes
  // first because the quoted source code can itself contain "warn" or "Error:".
  const continuation = /^(?:\s{2,}|\s*at\s|\s*>?\s*\d+\s\||[}\]])/.test(line);
  if (continuation && previousLevel && previousLevel !== "INFO") {
    return previousLevel;
  }
  if (/⨯|\bERROR\b|\b\w*Error:|^\s*\[?error\]?\b/.test(line)) {
    return "ERROR";
  }
  if (/⚠|\bWARN\b|\b\w*Warning:|^\s*\[?warn(?:ing)?\]?(?:\s|:|$)/.test(line)) {
    return "WARN";
  }
  if (continuation && previousLevel) {
    return previousLevel;
  }
  return stream === "stderr" ? "ERROR" : "INFO";
}

export function formatLogTime(date = new Date()) {
  const pad = (value) => String(Math.trunc(Math.abs(value))).padStart(2, "0");
  const offset = -date.getTimezoneOffset();
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())} ` +
    `${offset >= 0 ? "+" : "-"}${pad(offset / 60)}:${pad(offset % 60)}`
  );
}

export function createLogFile({
  file = resolveLogFile(),
  maxBytes = DEFAULT_MAX_BYTES,
  keep = DEFAULT_KEEP,
} = {}) {
  let failed = false;
  let size = 0;

  // A full disk or read-only folder must never take the app down.
  function guarded(work) {
    if (failed) {
      return;
    }
    try {
      work();
    } catch (error) {
      failed = true;
      console.error(`Log file ${file} is not writable, continuing without it: ${error.message}`);
    }
  }

  guarded(() => {
    mkdirSync(path.dirname(file), { recursive: true });
    size = existsSync(file) ? statSync(file).size : 0;
  });

  function rotate() {
    rmSync(`${file}.${keep}`, { force: true });
    for (let index = keep - 1; index >= 1; index -= 1) {
      if (existsSync(`${file}.${index}`)) {
        renameSync(`${file}.${index}`, `${file}.${index + 1}`);
      }
    }
    if (existsSync(file)) {
      renameSync(file, `${file}.1`);
    }
    size = 0;
  }

  function write(level, message) {
    guarded(() => {
      const entry = `${formatLogTime()} ${level.padEnd(5)} ${message}\n`;
      const bytes = Buffer.byteLength(entry);
      if (size > 0 && size + bytes > maxBytes) {
        rotate();
      }
      appendFileSync(file, entry, { mode: 0o600 });
      size += bytes;
    });
  }

  /** Splits a stream into lines and writes each one with a level. */
  function capture(stream) {
    const decoder = new StringDecoder("utf8");
    let rest = "";
    let previousLevel = null;

    function writeLine(raw) {
      const line = redactLogLine(raw.replace(ANSI_PATTERN, "").trimEnd());
      if (!line.trim()) {
        return;
      }
      previousLevel = detectLogLevel(line, stream, previousLevel);
      write(previousLevel, line);
    }

    return {
      push(chunk) {
        const lines = (rest + decoder.write(chunk)).split(/\r?\n/);
        rest = lines.pop() ?? "";
        lines.forEach(writeLine);
      },
      end() {
        writeLine(rest + decoder.end());
        rest = "";
      },
    };
  }

  return { file, write, capture };
}
