import { describe, expect, it } from "vitest";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";
import {
  canEditTimeEntry,
  canTrackOwnTime,
  canViewTimeReports,
  checkoutBlockedByTimer,
  durationMinutesBetween,
  isPositiveDuration,
  isWithinEditWindow,
  sumDurationMinutes,
} from "@/lib/time-tracking";
import { toTimeTrackingCsv } from "@/lib/time-tracking-csv";

const admin = {
  id: "admin",
  permissions: ROLE_PERMISSIONS.ADMIN,
  roles: ["ADMIN"],
};
const employee = {
  id: "emp",
  permissions: ROLE_PERMISSIONS.EMPLOYEE,
  roles: ["EMPLOYEE"],
};
const viewer = {
  id: "viewer",
  permissions: ROLE_PERMISSIONS.VIEWER,
  roles: ["VIEWER"],
};

describe("timer duration and checkout", () => {
  it("calculates server duration and never stores a zero-minute completed timer", () => {
    expect(
      durationMinutesBetween(
        new Date("2026-12-21T10:00:00.000Z"),
        new Date("2026-12-21T10:45:00.000Z"),
      ),
    ).toBe(45);
    expect(
      durationMinutesBetween(
        new Date("2026-12-21T10:00:00.000Z"),
        new Date("2026-12-21T10:00:20.000Z"),
      ),
    ).toBe(1);
    expect(isPositiveDuration(0)).toBe(false);
    expect(isPositiveDuration(30)).toBe(true);
  });

  it("blocks checkout while a timer is running and ignores voided minutes", () => {
    expect(checkoutBlockedByTimer(true)).toBe(true);
    expect(checkoutBlockedByTimer(false)).toBe(false);
    expect(
      sumDurationMinutes([
        { durationMinutes: 20, status: "COMPLETED" },
        { durationMinutes: 15, status: "VOIDED" },
        { durationMinutes: null, status: "RUNNING" },
      ]),
    ).toBe(20);
  });
});

describe("time entry permissions and reports", () => {
  it("lets employees track their own time and blocks viewers", () => {
    expect(canTrackOwnTime(employee)).toBe(true);
    expect(canTrackOwnTime(viewer)).toBe(false);
    expect(canViewTimeReports(admin)).toBe(true);
    expect(canViewTimeReports(employee)).toBe(false);
  });

  it("allows employee edits inside the window and manager/admin edits after it", () => {
    const startedAt = new Date("2026-12-01T10:00:00.000Z");
    const now = new Date("2026-12-21T10:00:00.000Z");
    expect(isWithinEditWindow(new Date("2026-12-20T10:00:00.000Z"), now)).toBe(true);
    expect(
      canEditTimeEntry(
        employee,
        { employeeUserId: "emp", startedAt: new Date("2026-12-20T10:00:00.000Z"), status: "COMPLETED" },
        now,
      ),
    ).toBe(true);
    expect(
      canEditTimeEntry(
        employee,
        { employeeUserId: "emp", startedAt, status: "COMPLETED" },
        now,
      ),
    ).toBe(false);
    expect(
      canEditTimeEntry(
        admin,
        { employeeUserId: "emp", startedAt, status: "COMPLETED" },
        now,
      ),
    ).toBe(true);
  });

  it("exports time rows without treating them as attendance", () => {
    const csv = toTimeTrackingCsv([
      {
        employeeCode: "EMP-0001",
        employeeName: "Super Admin",
        projectName: "Core Platform",
        issueKey: "CORE-1",
        issueTitle: "Board columns",
        startedAt: new Date("2026-12-21T10:00:00.000Z"),
        endedAt: new Date("2026-12-21T10:30:00.000Z"),
        durationMinutes: 30,
        source: "TIMER",
        status: "COMPLETED",
        description: "Board work",
      },
    ]);
    expect(csv).toContain("durationMinutes");
    expect(csv).toContain("CORE-1");
    expect(csv).not.toContain("workedMinutes");
  });
});
