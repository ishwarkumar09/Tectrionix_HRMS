import { describe, expect, it } from "vitest";
import { notificationDedupeKey } from "@/lib/notification-links";
import { consumeRateLimit } from "@/lib/rate-limit";

describe("concurrent operation safeguards", () => {
  it("uses the same notification key for retried issue assignments", () => {
    const first = notificationDedupeKey("issue.assigned", "issue-1");
    const retry = notificationDedupeKey("issue.assigned", "issue-1");
    expect(first).toBe(retry);
  });

  it("rejects a burst of login attempts after the limit", () => {
    const key = `login-burst-${Date.now()}`;
    const results = Array.from({ length: 12 }, () => consumeRateLimit(key, 10, 60_000).allowed);
    expect(results.filter(Boolean)).toHaveLength(10);
    expect(results.at(-1)).toBe(false);
  });
});
