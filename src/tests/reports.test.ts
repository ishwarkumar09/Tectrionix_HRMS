import { describe, expect, it } from "vitest";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";
import { consumeRateLimit } from "@/lib/rate-limit";
import {
  canViewHrReports,
  canViewProjectReports,
  canViewReport,
} from "@/lib/report-access";
import {
  isOverdueIssue,
  monthRange,
  paginateRows,
  remainingLeave,
  REPORT_DEFINITION_BY_REPORT,
  REPORT_METRIC_LABELS,
  summarizeDailyAttendance,
  summarizeEstimatedVsActual,
  summarizeIssueStatus,
  summarizeMonthlyAttendance,
  summarizeWorkload,
} from "@/lib/report-metrics";
import { notificationDedupeKey, notificationHref, extractMentionTokens } from "@/lib/notification-links";

const hr = { permissions: ROLE_PERMISSIONS.HR };
const manager = { permissions: ROLE_PERMISSIONS.MANAGER };
const employee = { permissions: ROLE_PERMISSIONS.EMPLOYEE };
const viewer = { permissions: ROLE_PERMISSIONS.VIEWER };

describe("report metrics", () => {
  it("calculates remaining leave from stored balances", () => {
    expect(
      remainingLeave({ openingBalance: 12, accrued: 0, adjusted: 1, used: 3 }),
    ).toBe(10);
  });

  it("treats overdue as due before organization-local today and not done", () => {
    expect(isOverdueIssue("2026-12-20", "2026-12-21", "IN_PROGRESS")).toBe(true);
    expect(isOverdueIssue("2026-12-21", "2026-12-21", "TODO")).toBe(false);
    expect(isOverdueIssue("2026-12-20", "2026-12-21", "DONE")).toBe(false);
  });

  it("uses organization timezone for month boundaries", () => {
    const utcEvening = new Date("2026-12-31T20:30:00.000Z");
    expect(getLocalWorkDate(utcEvening, "Asia/Kolkata")).toBe("2027-01-01");
    expect(monthRange("2026-02-10")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(monthRange("2024-02-10")).toEqual({ from: "2024-02-01", to: "2024-02-29" });
  });

  it("summarizes daily, monthly, workload, status, and estimate metrics", () => {
    const attendance = [
      {
        employeeId: "e1",
        employeeCode: "EMP-0002",
        firstName: "Asha",
        lastName: "Rao",
        workDate: "2026-12-01",
        status: "LATE",
        lateByMinutes: 12,
        earlyLeaveByMinutes: 0,
        totalWorkedMinutes: 470,
      },
      {
        employeeId: "e1",
        employeeCode: "EMP-0002",
        firstName: "Asha",
        lastName: "Rao",
        workDate: "2026-12-02",
        status: "ABSENT",
        lateByMinutes: 0,
        earlyLeaveByMinutes: 0,
        totalWorkedMinutes: 0,
      },
    ];
    expect(summarizeDailyAttendance(attendance)).toMatchObject({
      present: 1,
      absent: 1,
      late: 1,
    });
    expect(summarizeMonthlyAttendance(attendance)[0]).toMatchObject({
      month: "2026-12",
      present: 1,
      absent: 1,
      workedMinutes: 470,
    });
    expect(
      summarizeIssueStatus([
        { statusName: "To Do", statusCategory: "TODO" },
        { statusName: "To Do", statusCategory: "TODO" },
        { statusName: "Done", statusCategory: "DONE" },
      ]),
    ).toEqual([
      { statusName: "To Do", statusCategory: "TODO", count: 2 },
      { statusName: "Done", statusCategory: "DONE", count: 1 },
    ]);
    expect(
      summarizeWorkload([
        { assigneeName: "Asha Rao", statusCategory: "TODO", isBlocked: true },
        { assigneeName: "Asha Rao", statusCategory: "DONE", isBlocked: false },
      ])[0],
    ).toMatchObject({ open: 1, done: 1, blocked: 1 });
    expect(
      summarizeEstimatedVsActual([
        {
          issueId: "i1",
          issueKey: "DEMO-1",
          issueTitle: "Login",
          estimateMinutes: 60,
          durationMinutes: 25,
        },
        {
          issueId: "i1",
          issueKey: "DEMO-1",
          issueTitle: "Login",
          estimateMinutes: 60,
          durationMinutes: 20,
        },
      ])[0],
    ).toMatchObject({ estimateMinutes: 60, actualMinutes: 45 });
  });

  it("labels report metrics for the selected report", () => {
    expect(REPORT_METRIC_LABELS.dailyAttendance).toBe("Daily attendance");
    expect(REPORT_DEFINITION_BY_REPORT.attendance).toBe("dailyAttendance");
    expect(REPORT_DEFINITION_BY_REPORT["monthly-attendance"]).toBe("monthlyAttendance");
  });

  it("paginates detailed report rows", () => {
    const page = paginateRows([1, 2, 3, 4], 2, 2);
    expect(page.rows).toEqual([3, 4]);
    expect(page.totalPages).toBe(2);
  });
});

describe("report authorization", () => {
  it("lets HR and managers view HR reports and keeps employees off the reports hub", () => {
    expect(canViewHrReports(hr)).toBe(true);
    expect(canViewHrReports(manager)).toBe(true);
    expect(canViewProjectReports(manager)).toBe(true);
    expect(canViewHrReports(employee)).toBe(false);
    expect(canViewReport(employee, "headcount")).toBe(false);
    expect(canViewHrReports(viewer)).toBe(true);
    expect(canViewProjectReports(viewer)).toBe(true);
  });
});

describe("notifications and rate limits", () => {
  it("builds stable notification links and mention tokens", () => {
    expect(
      notificationHref({
        type: "issue.assigned",
        entityType: "issue",
        entityId: "issue-1",
        projectId: "project-1",
      }),
    ).toBe("/projects/project-1?issue=issue-1");
    expect(
      notificationHref({
        type: "leave.approval_reminder",
        entityType: "leave_request",
        entityId: "leave-1",
      }),
    ).toBe("/leave/team-requests");
    expect(extractMentionTokens("Please review @asha and @Asha")).toEqual(["asha"]);
    expect(notificationDedupeKey("leave.submitted", "req-1")).toBe("leave.submitted:req-1");
  });

  it("blocks a key after the configured number of attempts", () => {
    const key = `test-${Date.now()}`;
    expect(consumeRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(consumeRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(consumeRateLimit(key, 2, 60_000).allowed).toBe(false);
  });
});
