import { describe, expect, it } from "vitest";
import {
  clockToMinutes,
  formatWorkedMinutes,
  lateByMinutes,
  minutesBetween,
} from "@/lib/attendance";
import { hashInviteToken, inviteUrl } from "@/lib/invite-token";

describe("attendance calculations", () => {
  it("counts late minutes after the grace period", () => {
    const checkInAt = new Date("2026-12-24T04:20:00.000Z");
    expect(
      lateByMinutes({
        checkInAt,
        timezone: "Asia/Kolkata",
        workStartTime: "09:30:00",
        gracePeriodMinutes: 15,
      }),
    ).toBe(5);
  });

  it("formats worked time and session length", () => {
    expect(clockToMinutes("09:30:00")).toBe(570);
    expect(minutesBetween(new Date("2026-12-24T04:00:00.000Z"), new Date("2026-12-24T05:30:00.000Z"))).toBe(90);
    expect(formatWorkedMinutes(90)).toBe("1h 30m");
  });
});

describe("portal invites", () => {
  it("hashes tokens and builds invite links", () => {
    expect(hashInviteToken("abc")).toHaveLength(64);
    expect(inviteUrl("http://localhost:3000/", "token-1")).toBe(
      "http://localhost:3000/invite/token-1",
    );
  });
});
