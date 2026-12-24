import { describe, expect, it } from "vitest";
import {
  KEYBOARD_SHORTCUTS,
  projectIdFromPath,
  shortcutHref,
} from "@/lib/keyboard-shortcuts";
import { consumeRateLimit } from "@/lib/rate-limit";

describe("phase 8 project readiness", () => {
  it("documents the enterprise keyboard shortcuts", () => {
    expect(KEYBOARD_SHORTCUTS.map((item) => item.keys)).toEqual(
      expect.arrayContaining(["C", "Q", "W", "A", "E", "G then B", "G then S", "G then P", "?"]),
    );
  });

  it("resolves project chords without leaving the current project", () => {
    const projectId = "f4d0aa83-b354-40bf-be55-d7ede59f8847";
    expect(projectIdFromPath(`/projects/${projectId}/board`)).toBe(projectId);
    expect(shortcutHref("b", `/projects/${projectId}`)).toBe(`/projects/${projectId}/backlog`);
    expect(shortcutHref("s", `/projects/${projectId}/planning`)).toBe(`/projects/${projectId}/board`);
    expect(shortcutHref("p", `/projects/${projectId}`)).toBe("/projects");
    expect(shortcutHref("b", "/projects")).toBe("/projects");
  });

  it("rate-limits repeated reminder job starts", () => {
    const key = `reminders-${Date.now()}`;
    expect(consumeRateLimit(key, 1, 60_000).allowed).toBe(true);
    expect(consumeRateLimit(key, 1, 60_000).allowed).toBe(false);
  });
});
