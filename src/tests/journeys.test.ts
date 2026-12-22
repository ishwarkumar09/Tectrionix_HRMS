import { describe, expect, it } from "vitest";
import { flattenNavigation, getVisibleNavigation } from "@/lib/navigation";
import { ROLE_PERMISSIONS } from "@/lib/permission-catalog";
import { canViewProject } from "@/lib/project-access";
import { checkoutBlockedByTimer } from "@/lib/time-tracking";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { canViewHrReports, canViewProjectReports } from "@/lib/report-access";

function user(role: keyof typeof ROLE_PERMISSIONS, id = role.toLowerCase()) {
  return {
    id,
    roles: [role],
    permissions: ROLE_PERMISSIONS[role],
  };
}

describe("core role journeys", () => {
  it("lets an employee open self-service pages and hides HR reports", () => {
    const employee = user("EMPLOYEE");
    const nav = flattenNavigation(getVisibleNavigation(employee.permissions)).map(
      (item) => item.href,
    );
    expect(nav).toContain("/attendance/my-attendance");
    expect(nav).toContain("/leave/my-requests");
    expect(nav).toContain("/attendance/shifts");
    expect(nav).toContain("/timesheets");
    expect(nav).toContain("/projects");
    expect(nav).toContain("/people/my-onboarding");
    expect(nav).toContain("/people/my-exit");
    expect(nav).toContain("/payroll/my-payslips");
    expect(nav).toContain("/payroll/my-expenses");
    expect(nav).toContain("/talent/my-reviews");
    expect(nav).toContain("/talent/my-goals");
    expect(nav).toContain("/talent/my-learning");
    expect(nav).not.toContain("/talent/cycles");
    expect(nav).not.toContain("/payroll/periods");
    expect(nav).not.toContain("/hiring/requisitions");
    expect(nav).not.toContain("/reports");
    expect(nav).not.toContain("/settings");
    expect(canViewHrReports(employee)).toBe(false);
  });

  it("lets a manager review team attendance, leave, and scoped reports", () => {
    const manager = user("MANAGER");
    const nav = getVisibleNavigation(manager.permissions).flatMap((item) => [
      item.href,
      ...(item.children?.map((child) => child.href) ?? []),
    ]);
    expect(nav).toContain("/attendance/team");
    expect(nav).toContain("/leave/team-requests");
    expect(nav).toContain("/payroll/expenses");
    expect(nav).toContain("/talent/reviews");
    expect(nav).toContain("/talent/goals");
    expect(nav).not.toContain("/talent/succession");
    expect(nav).not.toContain("/payroll/compensation");
    expect(nav).toContain("/reports");
    expect(canViewHrReports(manager)).toBe(true);
    expect(
      visibleEmployeeIds(manager, "mgr", [
        { id: "mgr", managerId: null },
        { id: "emp-1", managerId: "mgr" },
        { id: "emp-2", managerId: "other" },
      ]),
    ).toEqual(new Set(["mgr", "emp-1"]));
  });

  it("lets HR manage people, policies, and organization-wide reports", () => {
    const hr = user("HR");
    const nav = flattenNavigation(getVisibleNavigation(hr.permissions)).map(
      (item) => item.href,
    );
    expect(nav).toContain("/people/employees");
    expect(nav).toContain("/reports");
    expect(nav).toContain("/attendance/shifts");
    expect(nav).toContain("/hiring/requisitions");
    expect(nav).toContain("/people/onboarding");
    expect(nav).toContain("/people/probation");
    expect(nav).toContain("/people/exits");
    expect(nav).toContain("/payroll/periods");
    expect(nav).toContain("/payroll/statutory");
    expect(nav).toContain("/talent/cycles");
    expect(nav).toContain("/talent/succession");
    expect(hr.permissions).toContain("leave.manage_policy");
    expect(hr.permissions).toContain("hiring.manage");
    expect(hr.permissions).toContain("lifecycle.manage");
    expect(hr.permissions).toContain("attendance.manage");
    expect(hr.permissions).toContain("shifts.manage");
    expect(hr.permissions).toContain("leave.adjust");
    expect(canViewHrReports(hr)).toBe(true);
  });

  it("lets an admin configure settings and view every project", () => {
    const admin = user("ADMIN");
    const nav = flattenNavigation(getVisibleNavigation(admin.permissions)).map(
      (item) => item.href,
    );
    expect(nav).toContain("/settings");
    expect(canViewProject(admin, null)).toBe(true);
    expect(canViewProjectReports(admin)).toBe(true);
  });

  it("keeps attendance checkout independent from a stopped timer and blocked while running", () => {
    expect(checkoutBlockedByTimer(false)).toBe(false);
    expect(checkoutBlockedByTimer(true)).toBe(true);
  });
});
