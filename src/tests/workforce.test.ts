import { describe, expect, it } from "vitest";
import { overtimeMinutes } from "@/lib/attendance-calculations";
import { isIpAllowed } from "@/lib/ip-allowlist";
import {
  calculateLeaveDuration,
  carryForwardOpeningBalance,
} from "@/lib/leave-calculations";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";
import {
  assignmentCoversDate,
  pickShiftAssignment,
  shiftsOverlap,
  weekPeriod,
} from "@/lib/shift-resolution";
import { canEditTimeEntry } from "@/lib/time-tracking";
import { flattenNavigation, getVisibleNavigation } from "@/lib/navigation";
import { visibleShiftEmployeeIds } from "@/lib/workforce-access";

describe("phase 2 workforce rules", () => {
  it("counts intervening week offs when sandwich policy is on", () => {
    expect(
      calculateLeaveDuration({
        startDate: "2026-12-24",
        endDate: "2026-12-28",
        isHalfDay: false,
        weekOffDays: [0, 6],
        holidayDates: ["2026-12-25"],
        timezone: "Asia/Kolkata",
        sandwichPolicy: true,
      }),
    ).toBe(5);
  });

  it("caps carry-forward at the policy limit", () => {
    expect(
      carryForwardOpeningBalance({ previousAvailable: 8, carryForwardLimit: 5 }),
    ).toBe(5);
    expect(
      carryForwardOpeningBalance({ previousAvailable: 2, carryForwardLimit: 5 }),
    ).toBe(2);
  });

  it("computes overtime only after required minutes and the minimum threshold", () => {
    expect(
      overtimeMinutes({
        totalWorkedMinutes: 540,
        requiredWorkMinutes: 480,
        overtimeEnabled: true,
        overtimeAfterMinutes: 0,
        minOvertimeMinutes: 30,
      }),
    ).toBe(60);
    expect(
      overtimeMinutes({
        totalWorkedMinutes: 500,
        requiredWorkMinutes: 480,
        overtimeEnabled: true,
        minOvertimeMinutes: 30,
      }),
    ).toBe(0);
  });

  it("allows every network when the IP allowlist is empty", () => {
    expect(isIpAllowed("203.0.113.10", [])).toBe(true);
    expect(isIpAllowed("203.0.113.10", ["203.0.113.0/24"])).toBe(true);
    expect(isIpAllowed("198.51.100.10", ["203.0.113.0/24"])).toBe(false);
  });

  it("resolves employee assignments before department assignments", () => {
    const assignments = [
      {
        employeeId: null,
        departmentId: "dept-1",
        effectiveFrom: "2026-01-01",
        effectiveTo: null,
        shiftId: "dept-shift",
      },
      {
        employeeId: "emp-1",
        departmentId: null,
        effectiveFrom: "2026-12-01",
        effectiveTo: null,
        shiftId: "emp-shift",
      },
    ];
    expect(assignmentCoversDate(assignments[0]!, "2026-12-22")).toBe(true);
    expect(
      pickShiftAssignment(assignments, "emp-1", "dept-1", "2026-12-22")?.shiftId,
    ).toBe("emp-shift");
  });

  it("detects overlapping overnight shifts and week periods", () => {
    expect(
      shiftsOverlap(
        { startTime: "22:00", endTime: "06:00", crossesMidnight: true },
        { startTime: "05:00", endTime: "13:00", crossesMidnight: false },
      ),
    ).toBe(true);
    expect(weekPeriod("2026-12-22", 1)).toEqual({
      start: "2026-12-21",
      end: "2026-12-27",
    });
  });

  it("locks time entries that belong to a submitted timesheet", () => {
    expect(
      canEditTimeEntry(
        {
          id: "emp",
          permissions: ROLE_PERMISSIONS.EMPLOYEE,
          roles: ["EMPLOYEE"],
        },
        {
          employeeUserId: "emp",
          startedAt: new Date("2026-12-21T10:00:00.000Z"),
          status: "COMPLETED",
          timesheetId: "sheet-1",
        },
        new Date("2026-12-22T10:00:00.000Z"),
      ),
    ).toBe(false);
  });

  it("shows workforce pages to employees and managers without exposing shift admin to employees", () => {
    const employeeNav = flattenNavigation(
      getVisibleNavigation(ROLE_PERMISSIONS.EMPLOYEE),
    ).map((item) => item.href);
    const managerNav = flattenNavigation(
      getVisibleNavigation(ROLE_PERMISSIONS.MANAGER),
    ).map((item) => item.href);
    expect(employeeNav).toContain("/attendance/shifts");
    expect(employeeNav).toContain("/timesheets");
    expect(employeeNav).toContain("/leave/holidays");
    expect(managerNav).toContain("/attendance/overtime");
    expect(ROLE_PERMISSIONS.EMPLOYEE).not.toContain("shifts.manage");
    expect(ROLE_PERMISSIONS.HR).toContain("leave.adjust");
    expect(
      visibleShiftEmployeeIds(
        { permissions: ROLE_PERMISSIONS.EMPLOYEE },
        "emp-1",
        [{ id: "emp-1", managerId: "mgr" }],
      ),
    ).toEqual(new Set(["emp-1"]));
  });
});
