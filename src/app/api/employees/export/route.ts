import {
  getEmployeeByUserId,
  listEmployeesForExport,
  listManagerLinks,
} from "@/db/queries/employees";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { hasPermission } from "@/lib/permission-check";
import { getCurrentUser } from "@/lib/session";
import { employeeListQuerySchema } from "@/lib/validators/employees";
import { writeAuditLog } from "@/lib/audit";
import { limitSensitiveRequest } from "@/lib/sensitive-request";

function csvEscape(value: string) {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export async function GET(request: Request) {
  const limited = limitSensitiveRequest(request, "employees-export");
  if (limited) {
    return limited;
  }
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!hasPermission(user, "employees.export")) {
    return new Response("Forbidden", { status: 403 });
  }

  const url = new URL(request.url);
  const parsed = employeeListQuerySchema.safeParse({
    q: url.searchParams.get("q") ?? "",
    departmentId: url.searchParams.get("departmentId") || undefined,
    designationId: url.searchParams.get("designationId") || undefined,
    managerId: url.searchParams.get("managerId") || undefined,
    employmentStatus: url.searchParams.get("employmentStatus") || undefined,
    employmentType: url.searchParams.get("employmentType") || undefined,
    workLocation: url.searchParams.get("workLocation") || undefined,
    officeId: url.searchParams.get("officeId") || undefined,
    joinedFrom: url.searchParams.get("joinedFrom") || undefined,
    joinedTo: url.searchParams.get("joinedTo") || undefined,
    page: "1",
  });
  const filters = parsed.success ? parsed.data : employeeListQuerySchema.parse({});
  const viewer = await getEmployeeByUserId(user.id);
  const links = await listManagerLinks();
  const visibleIds = visibleEmployeeIds(user, viewer?.id ?? null, links);
  const rows = await listEmployeesForExport({ ...filters, visibleIds });

  const header = [
    "Employee code",
    "Name",
    "Work email",
    "Department",
    "Designation",
    "Employment type",
    "Status",
    "Work location",
    "Joining date",
  ];
  const body = rows.map((row) =>
    [
      row.employeeCode,
      employeeDisplayName(row),
      row.workEmail,
      row.departmentName ?? "",
      row.designationName ?? "",
      row.employmentType,
      row.employmentStatus,
      row.workLocation,
      row.joiningDate,
    ]
      .map((value) => csvEscape(String(value)))
      .join(","),
  );

  await writeAuditLog({
    actorId: user.id,
    action: "employees.exported",
    entityType: "employee",
    afterData: { count: rows.length },
  });

  return new Response([header.join(","), ...body].join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="employees.csv"',
      "Cache-Control": "private, no-store",
    },
  });
}
