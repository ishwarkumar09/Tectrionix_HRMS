import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { listProjectsForUser } from "@/db/queries/projects";
import {
  listAttendanceReportRows,
  listHeadcountRows,
  listIssueReportRows,
  listLeaveReportRows,
  listTimeReportRows,
  listVelocityRows,
} from "@/db/queries/reports";
import { attendanceStatusLabel } from "@/lib/attendance-constants";
import { getLocalWorkDate, zonedLocalToUtc } from "@/lib/attendance-dates";
import { visibleAttendanceEmployeeIds } from "@/lib/attendance-scope";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { visibleLeaveEmployeeIds } from "@/lib/leave-access";
import { getOrganizationTimezone } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { isProjectAdmin } from "@/lib/project-access";
import { clientKeyFromRequest, consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { canViewReport } from "@/lib/report-access";
import {
  isOverdueIssue,
  remainingLeave,
  summarizeEstimatedVsActual,
  summarizeIssueStatus,
  summarizeMonthlyAttendance,
  summarizeWorkload,
} from "@/lib/report-metrics";
import { toReportCsv } from "@/lib/reports-csv";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/session";
import { employmentStatusLabel, workflowCategoryLabel } from "@/lib/status-labels";
import { reportQuerySchema } from "@/lib/validators/reports";

export async function GET(request: Request) {
  const limited = consumeRateLimit(clientKeyFromRequest(request, "reports-export"), 30, 60_000);
  if (!limited.allowed) {
    return rateLimitResponse(limited.retryAfterMs);
  }

  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!hasPermission(user, "reports.read")) {
    return new Response("Forbidden", { status: 403 });
  }

  const url = new URL(request.url);
  const parsed = reportQuerySchema.safeParse({
    from: url.searchParams.get("from") ?? "",
    to: url.searchParams.get("to") ?? "",
    departmentId: url.searchParams.get("departmentId") ?? "",
    projectId: url.searchParams.get("projectId") ?? "",
    report: url.searchParams.get("report") ?? "headcount",
  });
  const filters = parsed.success ? parsed.data : reportQuerySchema.parse({});
  if (!canViewReport(user, filters.report)) {
    return new Response("Forbidden", { status: 403 });
  }

  const employee = await getEmployeeByUserId(user.id);
  const links = await listManagerLinks();
  const timezone = await getOrganizationTimezone();
  const today = getLocalWorkDate(new Date(), timezone);
  const projects = await listProjectsForUser(user.id, isProjectAdmin(user));
  const projectIds = projects.map((project) => project.id);
  if (filters.projectId && !projectIds.includes(filters.projectId)) {
    return new Response("Forbidden", { status: 403 });
  }

  const hrVisibleIds = visibleEmployeeIds(user, employee?.id ?? null, links);
  const attendanceVisibleIds = visibleAttendanceEmployeeIds(user, employee?.id ?? null, links);
  const leaveVisibleIds = visibleLeaveEmployeeIds(user, employee?.id ?? null, links);

  let csv = "";
  if (filters.report === "attendance" || filters.report === "late-early" || filters.report === "monthly-attendance") {
    const rows = await listAttendanceReportRows({
      from: filters.from,
      to: filters.to,
      departmentId: filters.departmentId,
      visibleIds: attendanceVisibleIds,
    });
    if (filters.report === "monthly-attendance") {
      csv = toReportCsv(
        ["employeeCode", "name", "month", "present", "absent", "onLeave", "late", "workedMinutes"],
        summarizeMonthlyAttendance(rows).map((row) => [
          row.employeeCode,
          employeeDisplayName(row),
          row.month,
          row.present,
          row.absent,
          row.onLeave,
          row.late,
          row.workedMinutes,
        ]),
      );
    } else {
      const filtered =
        filters.report === "late-early"
          ? rows.filter((row) => row.lateByMinutes > 0 || row.earlyLeaveByMinutes > 0)
          : rows;
      csv = toReportCsv(
        ["employeeCode", "name", "workDate", "status", "lateByMinutes", "earlyLeaveByMinutes"],
        filtered.map((row) => [
          row.employeeCode,
          employeeDisplayName(row),
          row.workDate,
          attendanceStatusLabel(row.status),
          row.lateByMinutes,
          row.earlyLeaveByMinutes,
        ]),
      );
    }
  } else if (filters.report === "leave") {
    const { balances } = await listLeaveReportRows({
      departmentId: filters.departmentId,
      visibleIds: leaveVisibleIds,
    });
    csv = toReportCsv(
      ["employeeCode", "name", "leaveType", "used", "remaining"],
      balances.map((row) => [
        row.employeeCode,
        employeeDisplayName(row),
        row.leaveTypeName,
        row.used,
        remainingLeave(row),
      ]),
    );
  } else if (filters.report === "issues") {
    const rows = await listIssueReportRows({ projectId: filters.projectId, projectIds });
    csv = toReportCsv(
      ["status", "category", "count"],
      summarizeIssueStatus(rows).map((row) => [
        row.statusName,
        workflowCategoryLabel(row.statusCategory),
        row.count,
      ]),
    );
  } else if (filters.report === "blocked-overdue") {
    const rows = (await listIssueReportRows({ projectId: filters.projectId, projectIds })).filter(
      (row) => row.isBlocked || isOverdueIssue(row.dueDate, today, row.statusCategory),
    );
    csv = toReportCsv(
      ["issueKey", "title", "project", "assignee", "blocked", "dueDate"],
      rows.map((row) => [
        row.issueKey,
        row.title,
        row.projectName,
        row.assigneeName,
        row.isBlocked ? "yes" : "no",
        row.dueDate,
      ]),
    );
  } else if (filters.report === "workload") {
    const rows = await listIssueReportRows({ projectId: filters.projectId, projectIds });
    csv = toReportCsv(
      ["assignee", "open", "blocked", "done"],
      summarizeWorkload(rows).map((row) => [row.assigneeName, row.open, row.blocked, row.done]),
    );
  } else if (filters.report === "velocity") {
    const rows = await listVelocityRows({ projectId: filters.projectId, projectIds });
    csv = toReportCsv(
      ["sprint", "project", "committedPoints", "completedPoints"],
      rows.map((row) => [row.name, row.projectName, row.committedPoints, row.completedPoints]),
    );
  } else if (filters.report === "time" || filters.report === "estimate") {
    const rows = await listTimeReportRows({
      from: filters.from ? zonedLocalToUtc(filters.from, "00:00", timezone) : undefined,
      to: filters.to ? zonedLocalToUtc(filters.to, "23:59", timezone) : undefined,
      projectId: filters.projectId,
      projectIds,
      visibleIds: hrVisibleIds,
    });
    csv =
      filters.report === "estimate"
        ? toReportCsv(
            ["issueKey", "title", "estimateMinutes", "actualMinutes"],
            summarizeEstimatedVsActual(rows).map((row) => [
              row.issueKey,
              row.issueTitle,
              row.estimateMinutes,
              row.actualMinutes,
            ]),
          )
        : toReportCsv(
            ["employeeCode", "name", "project", "issueKey", "durationMinutes"],
            rows.map((row) => [
              row.employeeCode,
              row.employeeName,
              row.projectName,
              row.issueKey,
              row.durationMinutes,
            ]),
          );
  } else {
    const rows = await listHeadcountRows({
      departmentId: filters.departmentId,
      visibleIds: hrVisibleIds,
    });
    csv = toReportCsv(
      ["department", "status", "count"],
      rows.map((row) => [row.departmentName, employmentStatusLabel(row.status), row.count]),
    );
  }

  await writeAuditLog({
    actorId: user.id,
    action: "reports.exported",
    entityType: "report",
    afterData: { report: filters.report },
  });

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filters.report}-report.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
