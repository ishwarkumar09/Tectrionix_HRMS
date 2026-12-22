import { describe, expect, it } from "vitest";
import { flattenNavigation, getVisibleNavigation } from "@/lib/navigation";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";
import {
  assistantProviderStatus,
  emailChannelStatus,
  isRegisteredAction,
  matchesConditions,
  nextScheduleAt,
  parseWorkflowDefinition,
} from "@/lib/automation-constants";
import { notificationCategory, notificationHref } from "@/lib/notification-links";
import { exportReportFile, toSpreadsheetMl } from "@/lib/report-export";

describe("phase 7 automation and analytics", () => {
  it("accepts only registered workflow actions and evaluates conditions", () => {
    expect(isRegisteredAction("notify.send")).toBe(true);
    expect(isRegisteredAction("eval.user_code")).toBe(false);
    const definition = parseWorkflowDefinition({
      conditions: [{ field: "status", op: "eq", value: "PENDING" }],
      actions: [
        { key: "notify.send", params: { message: "Leave submitted" } },
        { key: "eval.user_code", params: { message: "nope" } },
      ],
      approvalLevels: 2,
      delayHours: 4,
    });
    expect(definition.actions).toHaveLength(1);
    expect(definition.approvalLevels).toBe(2);
    expect(matchesConditions({ status: "PENDING" }, definition.conditions)).toBe(true);
    expect(matchesConditions({ status: "APPROVED" }, definition.conditions)).toBe(false);
  });

  it("keeps assistant and email unconfigured without provider credentials", () => {
    expect(assistantProviderStatus().configured).toBe(false);
    expect(emailChannelStatus().configured).toBe(false);
    expect(assistantProviderStatus().message).toContain("authorized local records");
  });

  it("exports saved reports as csv, spreadsheet, and pdf", () => {
    const csv = exportReportFile("CSV", "Headcount", ["name"], [["Priya"]]);
    expect(String(csv.body)).toContain("Priya");
    expect(toSpreadsheetMl(["name"], [["Priya"]])).toContain("Priya");
    const pdf = exportReportFile("PDF", "Headcount", ["name"], [["Priya"]]);
    expect(Buffer.from(pdf.body as Buffer).subarray(0, 8).toString()).toBe("%PDF-1.4");
  });

  it("schedules the next report run and scopes automation navigation", () => {
    const next = nextScheduleAt("DAILY", new Date("2026-12-22T00:00:00Z"));
    expect(next.toISOString().slice(0, 10)).toBe("2026-12-23");
    expect(ROLE_PERMISSIONS.EMPLOYEE).toContain("assistant.use");
    expect(ROLE_PERMISSIONS.EMPLOYEE).not.toContain("workflows.manage");
    expect(ROLE_PERMISSIONS.HR).toContain("workflows.manage");
    expect(ROLE_PERMISSIONS.MANAGER).toContain("analytics.read");
    const employeeNav = flattenNavigation(getVisibleNavigation(ROLE_PERMISSIONS.EMPLOYEE)).map(
      (item) => item.href,
    );
    expect(employeeNav).toContain("/assistant");
    expect(employeeNav).toContain("/automation/approvals");
    expect(employeeNav).not.toContain("/automation/workflows");
    expect(employeeNav).not.toContain("/integrations");
  });

  it("routes workflow notifications and groups categories", () => {
    expect(notificationCategory("leave.submitted")).toBe("leave");
    expect(notificationCategory("workflow.notification")).toBe("workflow");
    expect(
      notificationHref({
        type: "approval.assigned",
        entityType: "approval_request",
        entityId: "apr-1",
      }),
    ).toBe("/automation/approvals");
  });
});
