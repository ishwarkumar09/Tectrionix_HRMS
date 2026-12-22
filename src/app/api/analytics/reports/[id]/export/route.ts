import { getSavedReport, loadReportRows } from "@/db/queries/automation";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { REPORT_SOURCE_FIELDS } from "@/lib/automation-constants";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { hasPermission } from "@/lib/permission-check";
import { applyReportFilters, exportReportFile } from "@/lib/report-export";
import { writeAuditLog } from "@/lib/audit";
import { limitSensitiveRequest } from "@/lib/sensitive-request";
import { getCurrentUser } from "@/lib/session";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const limited = limitSensitiveRequest(request, "analytics-export");
  if (limited) {
    return limited;
  }
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!hasPermission(user, "reports.manage") && !hasPermission(user, "analytics.read") && !hasPermission(user, "reports.read")) {
    return new Response("Forbidden", { status: 403 });
  }
  const { id } = await context.params;
  const report = await getSavedReport(id);
  if (!report) {
    return new Response("Not found", { status: 404 });
  }
  if (report.ownerUserId !== user.id && !report.shared && !hasPermission(user, "reports.manage")) {
    return new Response("Forbidden", { status: 403 });
  }
  const format = new URL(request.url).searchParams.get("format") ?? "CSV";
  const viewer = await getEmployeeByUserId(user.id);
  const links = await listManagerLinks();
  const visible = visibleEmployeeIds(user, viewer?.id ?? null, links);
  const fields = Array.isArray(report.fields) ? (report.fields as string[]) : [];
  const allowed = REPORT_SOURCE_FIELDS[report.source as keyof typeof REPORT_SOURCE_FIELDS] ?? fields;
  const selected = fields.filter((field) => allowed.includes(field));
  const rows = applyReportFilters(
    await loadReportRows(report.source, visible ? [...visible] : null, {
      userId: user.id,
      isAdmin: user.roles.includes("SUPER_ADMIN") || user.roles.includes("ADMIN"),
    }),
    (report.filters ?? {}) as { field?: string; value?: string },
    report.sortBy,
    report.sortDir,
  );
  await writeAuditLog({
    actorId: user.id,
    action: "analytics.report_exported",
    entityType: "saved_report",
    entityId: report.id,
    afterData: { format, rows: rows.length },
  });
  const file = exportReportFile(
    format,
    report.name,
    selected,
    rows.map((row) => selected.map((field) => row[field] ?? "")),
  );
  return new Response(file.body, {
    headers: {
      "content-type": file.contentType,
      "content-disposition": `attachment; filename="${report.name.replace(/[^a-z0-9-_]+/gi, "_")}.${file.extension}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
