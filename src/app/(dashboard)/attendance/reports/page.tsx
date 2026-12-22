import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { PersonCell } from "@/components/ui/avatar";
import { listAttendanceAdminRows } from "@/db/queries/attendance";
import { listActiveDepartments } from "@/db/queries/departments";
import {
  getEmployeeByUserId,
  listEmployeeOptions,
  listManagerLinks,
} from "@/db/queries/employees";
import { ATTENDANCE_STATUSES, attendanceStatusLabel } from "@/lib/attendance-constants";
import { formatDate, formatDurationMinutes } from "@/lib/format";
import { getOrganizationDateFormat } from "@/lib/organization";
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
  const dateFormat = await getOrganizationDateFormat();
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
            className={buttonClassName({ variant: "secondary" })}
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
            aria-label="Search name or code"
            className={`${filterControlClassName} w-full sm:max-w-xs`}
          />
          <input
            type="date"
            name="from"
            defaultValue={filters.from ?? ""}
            aria-label="From date"
            className={filterControlClassName}
          />
          <input
            type="date"
            name="to"
            defaultValue={filters.to ?? ""}
            aria-label="To date"
            className={filterControlClassName}
          />
          <select
            name="departmentId"
            defaultValue={filters.departmentId ?? ""}
            aria-label="Department"
            className={filterControlClassName}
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
            aria-label="Employee"
            className={filterControlClassName}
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
            aria-label="Status"
            className={filterControlClassName}
          >
            <option value="">All statuses</option>
            {ATTENDANCE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {attendanceStatusLabel(status)}
              </option>
            ))}
          </select>
          <button type="submit" className={buttonClassName({ variant: "secondary", className: "shrink-0" })}>
            Apply
          </button>
        </FilterBar>
      </form>
      <DataTable
        tableId="attendance-reports"
        rows={result.rows}
        getRowKey={(row) => row.id}
        emptyTitle="No attendance records"
        emptyDescription="Records appear after employees check in."
        enableSearch={false}
        serverPagination={{
          page: result.page,
          totalPages,
          total: result.total,
          pageSize: result.pageSize,
          previousHref:
            result.page > 1 ? `/attendance/reports?${queryString(result.page - 1)}` : undefined,
          nextHref:
            result.page < totalPages
              ? `/attendance/reports?${queryString(result.page + 1)}`
              : undefined,
        }}
        columns={[
          { key: "date", header: "Work date", render: (row) => formatDate(row.workDate, dateFormat), sortValue: (row) => row.workDate },
          {
            key: "employee",
            header: "Employee",
            hideable: false,
            render: (row) => (
              <PersonCell name={`${row.firstName} ${row.lastName}`} secondary={row.employeeCode} />
            ),
            sortValue: (row) => `${row.firstName} ${row.lastName}`,
          },
          {
            key: "department",
            header: "Department",
            render: (row) => row.departmentName ?? "Not assigned",
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{attendanceStatusLabel(row.status)}</Badge>,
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
                : "Not available",
          },
          {
            key: "worked",
            header: "Worked",
            render: (row) => formatDurationMinutes(row.totalWorkedMinutes),
          },
        ]}
      />
    </section>
  );
}

export default function AttendanceReportsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AttendanceReportsContent searchParams={searchParams} />
    </Suspense>
  );
}
