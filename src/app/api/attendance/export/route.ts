import { listAttendanceAdminRows } from "@/db/queries/attendance";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { toAttendanceCsv } from "@/lib/attendance-csv";
import { canExportAttendance, visibleAttendanceEmployeeIds } from "@/lib/attendance-scope";
import { clientKeyFromRequest, consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { writeAuditLog } from "@/lib/audit";
import { getCurrentUser } from "@/lib/session";
import { attendanceListQuerySchema } from "@/lib/validators/attendance";

export async function GET(request: Request) {
  const limited = consumeRateLimit(clientKeyFromRequest(request, "attendance-export"), 30, 60_000);
  if (!limited.allowed) {
    return rateLimitResponse(limited.retryAfterMs);
  }
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!canExportAttendance(user)) {
    return new Response("Forbidden", { status: 403 });
  }

  const url = new URL(request.url);
  const parsed = attendanceListQuerySchema.safeParse({
    q: url.searchParams.get("q") ?? "",
    departmentId: url.searchParams.get("departmentId") ?? "",
    employeeId: url.searchParams.get("employeeId") ?? "",
    status: url.searchParams.get("status") ?? "",
    date: url.searchParams.get("date") ?? "",
    from: url.searchParams.get("from") ?? "",
    to: url.searchParams.get("to") ?? "",
    page: "1",
  });
  const filters = parsed.success ? parsed.data : attendanceListQuerySchema.parse({});

  const viewer = await getEmployeeByUserId(user.id);
  const links = await listManagerLinks();
  const visibleIds = visibleAttendanceEmployeeIds(user, viewer?.id ?? null, links);

  if (
    filters.employeeId &&
    visibleIds &&
    !visibleIds.has(filters.employeeId)
  ) {
    return new Response("Forbidden", { status: 403 });
  }

  const result = await listAttendanceAdminRows({
    ...filters,
    visibleIds,
    unpaged: true,
  });

  await writeAuditLog({
    actorId: user.id,
    action: "attendance.exported",
    entityType: "attendance_record",
    afterData: { count: result.rows.length },
  });

  return new Response(toAttendanceCsv(result.rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="attendance.csv"',
      "Cache-Control": "private, no-store",
    },
  });
}
