import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fail } from "@/lib/action-result";
import { createLogFile, detectLogLevel, redactLogLine } from "../../scripts/log-file.mjs";

let dir: string;
let file: string;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "hrms-log-"));
  file = path.join(dir, "nested", "app.log");
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("log file", () => {
  it("removes secrets and personal data", () => {
    expect(redactLogLine(" GET /invite/86J8lgkZ-dn_5X 200 in 5ms")).toBe(
      " GET /invite/[redacted] 200 in 5ms",
    );
    expect(redactLogLine("GET /login?next=%2Finvite%2Fabc123 200")).not.toContain("abc123");
    expect(redactLogLine("postgresql://app:hunter2@db:5432/hrms")).not.toContain("hunter2");
    expect(redactLogLine("Authorization: Bearer abc.def")).not.toContain("abc.def");
    expect(redactLogLine('{"password":"hunter2","ok":true}')).toBe(
      '{"password":[redacted],"ok":true}',
    );
    expect(redactLogLine("params: priya,hash,42")).toBe("params: [redacted]");
    expect(redactLogLine("Sent to priya@example.com")).toBe("Sent to [redacted-email]");
    expect(redactLogLine(" GET /projects 200 in 92ms")).toBe(" GET /projects 200 in 92ms");
  });

  it("detects levels", () => {
    expect(detectLogLevel(" GET /projects 200 in 92ms", "stdout", "ERROR")).toBe("INFO");
    expect(detectLogLevel(" POST /api/auth/sign-in/email 403 in 9ms", "stdout", null)).toBe("WARN");
    expect(detectLogLevel(" GET /projects 500 in 9ms", "stdout", null)).toBe("ERROR");
    expect(detectLogLevel("⨯ Error: boom", "stderr", null)).toBe("ERROR");
    expect(detectLogLevel("    at readEnv (src/lib/env.ts:67:11)", "stderr", "ERROR")).toBe("ERROR");
    expect(detectLogLevel('> 2 | console.warn("x")', "stderr", "ERROR")).toBe("ERROR");
    expect(detectLogLevel("[warn] [action.failed] Project not found.", "stderr", null)).toBe("WARN");
    expect(detectLogLevel("[email.send] Connection refused", "stderr", null)).toBe("ERROR");
  });

  it("logs failed server actions", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(fail("Project not found.")).toEqual({ success: false, error: "Project not found." });
    expect(warn).toHaveBeenCalledWith("[warn] [action.failed] Project not found.");
    warn.mockRestore();
  });

  it("joins split chunks, strips colors, and flushes the last line", () => {
    const lines = createLogFile({ file }).capture("stdout");
    const bytes = Buffer.from("\u001b[32m✓\u001b[0m Ready\nlast line");
    lines.push(bytes.subarray(0, 6));
    lines.push(bytes.subarray(6));
    lines.end();
    const written = readFileSync(file, "utf8").trimEnd().split("\n");
    expect(written).toHaveLength(2);
    expect(written[0]).toMatch(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d [+-]\d\d:\d\d INFO {2}✓ Ready$/);
    expect(written[1]).toMatch(/last line$/);
  });

  it("rotates and keeps a limited number of old files", () => {
    const log = createLogFile({ file, maxBytes: 100, keep: 2 });
    for (let index = 0; index < 10; index += 1) {
      log.write("INFO", `entry ${index} ${"x".repeat(40)}`);
    }
    expect(readFileSync(file, "utf8")).toContain("entry 9");
    expect(existsSync(`${file}.1`)).toBe(true);
    expect(existsSync(`${file}.2`)).toBe(true);
    expect(existsSync(`${file}.3`)).toBe(false);
  });
});
