import { describe, expect, it } from "vitest";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";
import { canReviewLeaveRequest } from "@/lib/leave-access";
import {
  accruedForPolicy,
  calculateLeaveDuration,
  canDeductBalance,
  computeAvailableBalance,
  leaveRangesOverlap,
} from "@/lib/leave-calculations";

describe("leave duration and overlap", () => {
  it("excludes week offs and holidays from duration", () => {
    expect(
      calculateLeaveDuration({
        startDate: "2026-12-24",
        endDate: "2026-12-28",
        isHalfDay: false,
        weekOffDays: [0, 6],
        holidayDates: ["2026-12-25"],
        timezone: "Asia/Kolkata",
      }),
    ).toBe(2);
  });

  it("counts a half day only on a single working day", () => {
    expect(
      calculateLeaveDuration({
        startDate: "2026-12-21",
        endDate: "2026-12-21",
        isHalfDay: true,
        weekOffDays: [0, 6],
        holidayDates: [],
        timezone: "Asia/Kolkata",
      }),
    ).toBe(0.5);
  });

  it("detects overlapping leave ranges", () => {
    expect(
      leaveRangesOverlap("2026-12-21", "2026-12-23", "2026-12-23", "2026-12-24"),
    ).toBe(true);
    expect(
      leaveRangesOverlap("2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"),
    ).toBe(false);
  });
});

describe("leave balances", () => {
  it("computes available balance from the ledger fields", () => {
    expect(
      computeAvailableBalance({
        openingBalance: 2,
        accrued: 12,
        used: 3,
        adjusted: 1,
      }),
    ).toBe(12);
  });

  it("accrues monthly allowance through the current month", () => {
    expect(
      accruedForPolicy({
        accrualType: "MONTHLY",
        annualAllowance: 12,
        periodYear: 2026,
        asOfDate: "2026-12-21",
      }),
    ).toBe(12);
  });

  it("blocks a paid deduction that exceeds available balance", () => {
    expect(
      canDeductBalance({
        available: 1,
        duration: 2,
        allowNegativeBalance: false,
      }),
    ).toBe(false);
    expect(
      canDeductBalance({
        available: 1,
        duration: 2,
        allowNegativeBalance: true,
      }),
    ).toBe(true);
  });
});

describe("leave approval authorization", () => {
  const links = [
    { id: "mgr", managerId: null },
    { id: "emp", managerId: "mgr" },
  ];

  it("lets a manager approve a team request and blocks self-approval", () => {
    expect(
      canReviewLeaveRequest(
        {
          id: "manager-user",
          permissions: ROLE_PERMISSIONS.MANAGER,
          roles: ["MANAGER"],
        },
        "emp",
        "employee-user",
        "mgr",
        links,
      ),
    ).toBe(true);
    expect(
      canReviewLeaveRequest(
        {
          id: "employee-user",
          permissions: ROLE_PERMISSIONS.EMPLOYEE,
          roles: ["EMPLOYEE"],
        },
        "emp",
        "employee-user",
        "emp",
        links,
      ),
    ).toBe(false);
  });
});
