import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { listProjectsForUser } from "@/db/queries/projects";
import { listTimeEntries } from "@/db/queries/time-tracking";
import { isProjectAdmin } from "@/lib/project-access";
import { zonedLocalToUtc } from "@/lib/attendance-dates";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { getOrganizationTimezone } from "@/lib/organization";
import { clientKeyFromRequest, consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/session";
import { canViewTimeReports } from "@/lib/time-tracking";
import { toTimeTrackingCsv } from "@/lib/time-tracking-csv";
import { timeReportQuerySchema } from "@/lib/validators/time-tracking";

export async function GET(request: Request) {
  const limited = consumeRateLimit(clientKeyFromRequest(request, "time-export"), 30, 60_000);
  if (!limited.allowed) {
    return rateLimitResponse(limited.retryAfterMs);
  }
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!canViewTimeReports(user)) {
    return new Response("Forbidden", { status: 403 });
  }

  const url = new URL(request.url);
  const parsed = timeReportQuerySchema.safeParse({
    employeeId: url.searchParams.get("employeeId") ?? "",
    projectId: url.searchParams.get("projectId") ?? "",
    issueId: url.searchParams.get("issueId") ?? "",
    from: url.searchParams.get("from") ?? "",
    to: url.searchParams.get("to") ?? "",
  });
  const filters = parsed.success ? parsed.data : timeReportQuerySchema.parse({});
  const employee = await getEmployeeByUserId(user.id);
  const links = await listManagerLinks();
  const visibleIds = visibleEmployeeIds(user, employee?.id ?? null, links);
  const timezone = await getOrganizationTimezone();

  if (filters.employeeId && visibleIds && !visibleIds.has(filters.employeeId)) {
    return new Response("Forbidden", { status: 403 });
  }
  if (filters.projectId) {
    const projects = await listProjectsForUser(user.id, isProjectAdmin(user));
    if (!projects.some((project) => project.id === filters.projectId)) {
      return new Response("Forbidden", { status: 403 });
    }
  }

  const rows = await listTimeEntries({
    employeeId: filters.employeeId,
    employeeIds: filters.employeeId ? undefined : visibleIds ? [...visibleIds] : null,
    projectId: filters.projectId,
    issueId: filters.issueId,
    from: filters.from ? zonedLocalToUtc(filters.from, "00:00", timezone) : undefined,
    to: filters.to ? zonedLocalToUtc(filters.to, "23:59", timezone) : undefined,
  });

  await writeAuditLog({
    actorId: user.id,
    action: "time_tracking.exported",
    entityType: "time_entry",
    afterData: { count: rows.length },
  });

  return new Response(toTimeTrackingCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="time-tracking.csv"',
      "Cache-Control": "private, no-store",
    },
  });
}
