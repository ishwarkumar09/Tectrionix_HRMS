import { describe, expect, it } from "vitest";
import { notificationDedupeKey } from "@/lib/notification-links";
import { durationMinutesBetween } from "@/lib/time-tracking";
import { consumeRateLimit } from "@/lib/rate-limit";

describe("concurrent operation safeguards", () => {
  it("uses the same notification key for retried leave submissions", () => {
    const first = notificationDedupeKey("leave.submitted", "request-1");
    const retry = notificationDedupeKey("leave.submitted", "request-1");
    expect(first).toBe(retry);
  });

  it("calculates timer duration on the server even if stop is retried with the same timestamps", () => {
    const startedAt = new Date("2026-12-21T04:00:00.000Z");
    const endedAt = new Date("2026-12-21T04:30:00.000Z");
    expect(durationMinutesBetween(startedAt, endedAt)).toBe(30);
    expect(durationMinutesBetween(startedAt, endedAt)).toBe(30);
  });

  it("rejects a burst of login attempts after the limit", () => {
    const key = `login-burst-${Date.now()}`;
    const results = Array.from({ length: 12 }, () => consumeRateLimit(key, 10, 60_000).allowed);
    expect(results.filter(Boolean)).toHaveLength(10);
    expect(results.at(-1)).toBe(false);
  });
});
