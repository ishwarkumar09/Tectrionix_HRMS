import { hasAnyPermission, hasPermission } from "@/lib/permission-check";

type AccessUser = {
  permissions: readonly string[];
};

export const HR_REPORTS = [
  "headcount",
  "attendance",
  "monthly-attendance",
  "late-early",
  "leave",
] as const;

export const PROJECT_REPORTS = [
  "issues",
  "blocked-overdue",
  "workload",
  "velocity",
  "time",
  "estimate",
] as const;

export type ReportKey = (typeof HR_REPORTS)[number] | (typeof PROJECT_REPORTS)[number];

export function isHrReport(report: string): report is (typeof HR_REPORTS)[number] {
  return (HR_REPORTS as readonly string[]).includes(report);
}

export function canViewHrReports(user: AccessUser) {
  return (
    hasPermission(user, "reports.read") &&
    hasAnyPermission(user, [
      "employees.read_all",
      "employees.read_team",
      "employees.read_self",
      "attendance.read_all",
      "attendance.read_team",
      "attendance.read_self",
      "leave.read_all",
      "leave.read_team",
      "leave.read_self",
    ])
  );
}

export function canViewProjectReports(user: AccessUser) {
  return (
    hasPermission(user, "reports.read") &&
    hasAnyPermission(user, ["projects.read", "issues.read"])
  );
}

export function canViewReport(user: AccessUser, report: string) {
  if (isHrReport(report)) {
    return canViewHrReports(user);
  }
  return canViewProjectReports(user);
}

export function defaultReportForUser(user: AccessUser): ReportKey {
  if (canViewHrReports(user) && hasAnyPermission(user, ["employees.read_all", "employees.read_team"])) {
    return "headcount";
  }
  if (canViewProjectReports(user)) {
    return "issues";
  }
  return "attendance";
}
