import { describe, expect, it } from "vitest";
import {
  availableLeaveBalance,
  datesOverlap,
  leaveDuration,
} from "@/lib/leave";

describe("leave duration", () => {
  it("counts working days and skips weekends and holidays", () => {
    expect(
      leaveDuration({
        startDate: "2026-12-24",
        endDate: "2026-12-28",
        holidays: ["2026-12-25"],
      }),
    ).toBe(2);
  });

  it("counts a half day on a working day", () => {
    expect(
      leaveDuration({
        startDate: "2026-12-24",
        endDate: "2026-12-24",
        isHalfDay: true,
      }),
    ).toBe(0.5);
  });

  it("returns zero for a weekend half day", () => {
    expect(
      leaveDuration({
        startDate: "2026-12-26",
        endDate: "2026-12-26",
        isHalfDay: true,
      }),
    ).toBe(0);
  });
});

describe("leave balances and overlap", () => {
  it("derives available balance from the ledger fields", () => {
    expect(
      availableLeaveBalance({
        openingBalance: 2,
        accrued: 12,
        adjusted: 1,
        used: 3,
      }),
    ).toBe(12);
  });

  it("detects overlapping date ranges", () => {
    expect(datesOverlap("2026-12-24", "2026-12-26", "2026-12-26", "2026-12-28")).toBe(true);
    expect(datesOverlap("2026-12-24", "2026-12-25", "2026-12-26", "2026-12-28")).toBe(false);
  });
});
