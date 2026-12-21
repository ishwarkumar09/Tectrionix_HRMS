import { describe, expect, it } from "vitest";
import {
  canCheckIn,
  canCheckOut,
  canEndBreak,
  canStartBreak,
  earlyLeaveByMinutes,
  lateByMinutes,
  netWorkedMinutes,
  resolveAttendanceStatus,
  sessionMinutes,
} from "@/lib/attendance-calculations";
import { getLocalWorkDate, zonedLocalToUtc } from "@/lib/attendance-dates";
import { isUnpaidBreakType, normalizeBreakPolicy } from "@/lib/attendance-break-policy";
import {
  canReviewAttendanceCorrection,
} from "@/lib/attendance-corrections";
import { findOverlappingAssignment } from "@/lib/attendance-policy-overlap";
import { toAttendanceCsv } from "@/lib/attendance-csv";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";

const policy = {
  timezone: "Asia/Kolkata",
  workStartTime: "09:30:00",
  workEndTime: "18:30:00",
  gracePeriodMinutes: 15,
  requiredWorkMinutes: 480,
};

describe("attendance work dates", () => {
  it("uses the policy timezone for the local work date", () => {
    expect(
      getLocalWorkDate(new Date("2026-12-21T20:00:00.000Z"), "Asia/Kolkata"),
    ).toBe("2026-12-22");
    expect(
      getLocalWorkDate(new Date("2026-12-21T20:00:00.000Z"), "UTC"),
    ).toBe("2026-12-21");
  });
});

describe("attendance calculations", () => {
  it("calculates session minutes from server timestamps", () => {
    expect(
      sessionMinutes(
        new Date("2026-12-21T04:00:00.000Z"),
        new Date("2026-12-21T12:30:00.000Z"),
      ),
    ).toBe(510);
  });

  it("excludes unpaid breaks from net worked minutes", () => {
    expect(
      netWorkedMinutes(
        [
          {
            checkInAt: new Date("2026-12-21T04:00:00.000Z"),
            checkOutAt: new Date("2026-12-21T12:00:00.000Z"),
          },
        ],
        [
          {
            startAt: new Date("2026-12-21T07:00:00.000Z"),
            endAt: new Date("2026-12-21T07:30:00.000Z"),
          },
        ],
      ),
    ).toBe(450);
  });

  it("applies grace period before marking lateness", () => {
    expect(
      lateByMinutes(new Date("2026-12-21T04:10:00.000Z"), policy),
    ).toBe(0);
    expect(
      lateByMinutes(new Date("2026-12-21T04:20:00.000Z"), policy),
    ).toBe(20);
  });

  it("calculates early departure against policy end time", () => {
    expect(
      earlyLeaveByMinutes(new Date("2026-12-21T12:00:00.000Z"), policy),
    ).toBe(60);
  });

  it("marks half day after checkout below the threshold", () => {
    expect(
      resolveAttendanceStatus({
        lateByMinutes: 0,
        totalWorkedMinutes: 200,
        requiredWorkMinutes: 480,
        checkedOut: true,
      }),
    ).toBe("HALF_DAY");
  });
});

describe("attendance session invariants", () => {
  it("rejects duplicate check-in while a session is open", () => {
    expect(canCheckIn(true)).toBe(false);
    expect(canCheckIn(false)).toBe(true);
  });

  it("rejects check-out without an open session or with an open break", () => {
    expect(canCheckOut(false, false)).toBe(false);
    expect(canCheckOut(true, true)).toBe(false);
    expect(canCheckOut(true, false)).toBe(true);
  });
});

describe("break workflows", () => {
  it("allows a break only during an open session without another open break", () => {
    expect(canStartBreak(false, false)).toBe(false);
    expect(canStartBreak(true, true)).toBe(false);
    expect(canStartBreak(true, false)).toBe(true);
    expect(canEndBreak(false)).toBe(false);
    expect(canEndBreak(true)).toBe(true);
  });

  it("keeps paid breaks in worked time and excludes unpaid breaks", () => {
    const policy = normalizeBreakPolicy({
      requireEndBreakBeforeCheckout: true,
      unpaidBreakTypes: ["LUNCH"],
      maxBreakMinutes: null,
    });
    expect(isUnpaidBreakType("LUNCH", policy)).toBe(true);
    expect(isUnpaidBreakType("SHORT", policy)).toBe(false);
    expect(
      netWorkedMinutes(
        [
          {
            checkInAt: new Date("2026-12-21T04:00:00.000Z"),
            checkOutAt: new Date("2026-12-21T12:00:00.000Z"),
          },
        ],
        [
          {
            startAt: new Date("2026-12-21T07:00:00.000Z"),
            endAt: new Date("2026-12-21T07:30:00.000Z"),
            unpaid: true,
          },
          {
            startAt: new Date("2026-12-21T09:00:00.000Z"),
            endAt: new Date("2026-12-21T09:15:00.000Z"),
            unpaid: false,
          },
        ],
      ),
    ).toBe(450);
  });
});

describe("correction workflows", () => {
  const links = [
    { id: "mgr", managerId: null },
    { id: "emp", managerId: "mgr" },
  ];

  it("lets a manager review a team request and blocks self-approval", () => {
    expect(
      canReviewAttendanceCorrection(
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
      canReviewAttendanceCorrection(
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

  it("lets HR review another employee and keeps original values auditable in CSV", () => {
    expect(
      canReviewAttendanceCorrection(
        {
          id: "hr-user",
          permissions: ROLE_PERMISSIONS.HR,
          roles: ["HR"],
        },
        "emp",
        "employee-user",
        null,
        links,
      ),
    ).toBe(true);
    expect(
      toAttendanceCsv([
        {
          employeeCode: "EMP-0001",
          firstName: "Super",
          lastName: "Admin",
          departmentName: "Engineering",
          workDate: "2026-12-21",
          status: "HALF_DAY",
          firstCheckInAt: new Date("2026-12-21T11:19:00.000Z"),
          lastCheckOutAt: new Date("2026-12-21T11:19:00.000Z"),
          totalWorkedMinutes: 0,
          totalBreakMinutes: 0,
          lateByMinutes: 439,
          earlyLeaveByMinutes: 0,
        },
      ]),
    ).toContain("EMP-0001,Super Admin,Engineering,2026-12-21,HALF_DAY");
  });
});

describe("policy assignment overlap", () => {
  it("detects overlapping effective dates", () => {
    expect(
      findOverlappingAssignment(
        { effectiveFrom: "2026-06-01", effectiveTo: null },
        [{ id: "a", effectiveFrom: "2026-01-01", effectiveTo: "2026-12-31" }],
      )?.id,
    ).toBe("a");
    expect(
      findOverlappingAssignment(
        { effectiveFrom: "2027-01-01", effectiveTo: null },
        [{ id: "a", effectiveFrom: "2026-01-01", effectiveTo: "2026-12-31" }],
      ),
    ).toBeNull();
  });

  it("converts a policy-local correction time to UTC", () => {
    expect(
      zonedLocalToUtc("2026-12-21", "09:30", "Asia/Kolkata").toISOString(),
    ).toBe("2026-12-21T04:00:00.000Z");
  });
});
