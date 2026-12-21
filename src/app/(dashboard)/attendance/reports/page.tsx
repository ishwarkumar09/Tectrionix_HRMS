import { Suspense } from "react";
import Link from "next/link";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { listAttendanceAdminRows } from "@/db/queries/attendance";
import { listActiveDepartments } from "@/db/queries/departments";
import {
  getEmployeeByUserId,
  listEmployeeOptions,
  listManagerLinks,
} from "@/db/queries/employees";
import { attendanceStatusLabel } from "@/lib/attendance-constants";
import { formatMinutes } from "@/lib/attendance-dates";
import { visibleAttendanceEmployeeIds } from "@/lib/attendance-scope";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { formatInOrganizationTimezone } from "@/lib/organization-format";
import { getOrganizationTimezone } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";
import { attendanceListQuerySchema } from "@/lib/validators/attendance";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function AttendanceReportsContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const access = await requirePageAccess(["attendance.read_all", "reports.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="Attendance reports are limited to authorized users."
        />
      </section>
    );
  }

  const raw = await searchParams;
  const parsed = attendanceListQuerySchema.safeParse({
    q: firstValue(raw.q) ?? "",
    departmentId: firstValue(raw.departmentId) ?? "",
    employeeId: firstValue(raw.employeeId) ?? "",
    status: firstValue(raw.status) ?? "",
    from: firstValue(raw.from) ?? "",
    to: firstValue(raw.to) ?? "",
    page: firstValue(raw.page) ?? "1",
  });
  const filters = parsed.success ? parsed.data : attendanceListQuerySchema.parse({});
  const viewer = await getEmployeeByUserId(access.user.id);
  const links = await listManagerLinks();
  const visibleIds = visibleAttendanceEmployeeIds(
    access.user,
    viewer?.id ?? null,
    links,
  );
  const timezone = await getOrganizationTimezone();
  const [result, departments, employees] = await Promise.all([
    listAttendanceAdminRows({ ...filters, visibleIds }),
    listActiveDepartments(),
    listEmployeeOptions(visibleIds),
  ]);
  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));

  function queryString(page = result.page) {
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.departmentId) params.set("departmentId", filters.departmentId);
    if (filters.employeeId) params.set("employeeId", filters.employeeId);
    if (filters.status) params.set("status", filters.status);
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);
    params.set("page", String(page));
    return params.toString();
  }

  return (
    <section className="space-y-6">
      <PageHeader
        title="Attendance Reports"
        description="Filter attendance records by employee, department, date, and status."
        actions={
          <a
            href={`/api/attendance/export?${queryString(1)}`}
            className="rounded-lg border border-border px-3 py-2 text-sm"
          >
            Export CSV
          </a>
        }
      />
      <form>
        <FilterBar>
          <input
            name="q"
            defaultValue={filters.q}
            placeholder="Search name or code"
            className="w-full rounded-lg border border-input-border bg-input px-3 py-2 text-sm sm:max-w-xs"
          />
          <input
            type="date"
            name="from"
            defaultValue={filters.from ?? ""}
            className="rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
          />
          <input
            type="date"
            name="to"
            defaultValue={filters.to ?? ""}
            className="rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
          />
          <select
            name="departmentId"
            defaultValue={filters.departmentId ?? ""}
            className="rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
          >
            <option value="">All departments</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
          <select
            name="employeeId"
            defaultValue={filters.employeeId ?? ""}
            className="rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
          >
            <option value="">All employees</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employeeDisplayName(employee)}
              </option>
            ))}
          </select>
          <select
            name="status"
            defaultValue={filters.status ?? ""}
            className="rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
          >
            <option value="">All statuses</option>
            <option value="PRESENT">Present</option>
            <option value="LATE">Late</option>
            <option value="HALF_DAY">Half day</option>
            <option value="PENDING">Pending</option>
          </select>
          <button type="submit" className="rounded-lg border border-border px-3 py-2 text-sm">
            Apply
          </button>
        </FilterBar>
      </form>
      <DataTable
        rows={result.rows}
        getRowKey={(row) => row.id}
        emptyTitle="No attendance records"
        emptyDescription="Records appear after employees check in."
        columns={[
          { key: "date", header: "Work date", render: (row) => row.workDate },
          {
            key: "employee",
            header: "Employee",
            render: (row) => `${row.employeeCode} · ${row.firstName} ${row.lastName}`,
          },
          {
            key: "department",
            header: "Department",
            render: (row) => row.departmentName ?? "—",
          },
          {
            key: "status",
            header: "Status",
            render: (row) => attendanceStatusLabel(row.status),
          },
          {
            key: "in",
            header: "Check-in",
            render: (row) =>
              row.firstCheckInAt
                ? formatInOrganizationTimezone(row.firstCheckInAt, timezone, {
                    hour: "2-digit",
                    minute: "2-digit",
                    hourCycle: "h23",
                  })
                : "—",
          },
          {
            key: "worked",
            header: "Worked",
            render: (row) => formatMinutes(row.totalWorkedMinutes),
          },
        ]}
      />
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <p>
          {result.total} record{result.total === 1 ? "" : "s"}
        </p>
        <div className="flex gap-2">
          {result.page > 1 ? (
            <Link href={`/attendance/reports?${queryString(result.page - 1)}`} className="underline">
              Previous
            </Link>
          ) : null}
          <span>
            Page {result.page} of {totalPages}
          </span>
          {result.page < totalPages ? (
            <Link href={`/attendance/reports?${queryString(result.page + 1)}`} className="underline">
              Next
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export default function AttendanceReportsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading attendance reports...</p>}>
      <AttendanceReportsContent searchParams={searchParams} />
    </Suspense>
  );
}
