import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { AttendanceCalendar } from "@/components/attendance/attendance-calendar";
import { AttendanceDayDetail } from "@/components/attendance/attendance-day-detail";
import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { PersonCell } from "@/components/ui/avatar";
import {
  getAttendanceDayDetail,
  getDefaultAttendancePolicy,
  listAttendanceRecordsForEmployeesOnDate,
  listAttendanceRecordsForRange,
  listEmployeesForAttendanceScope,
} from "@/db/queries/attendance";
import { listActiveDepartments } from "@/db/queries/departments";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { calendarDaysForMonth } from "@/lib/attendance-calendar";
import { ATTENDANCE_STATUSES, attendanceStatusLabel } from "@/lib/attendance-constants";
import { getLocalWeekday, getLocalWorkDate, monthDateRange } from "@/lib/attendance-dates";
import { normalizeWeekOffDays } from "@/lib/attendance-break-policy";
import { visibleAttendanceEmployeeIds } from "@/lib/attendance-scope";
import { formatDurationMinutes } from "@/lib/format";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { getOrganizationDateFormat, getOrganizationTimezone, getOrganizationWeekStartsOn } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";
import { attendanceListQuerySchema } from "@/lib/validators/attendance";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function TeamAttendanceContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const access = await requirePageAccess([
    "attendance.read_team",
    "attendance.read_all",
    "attendance.manage",
  ]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You can only review team attendance you are allowed to see."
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
    date: firstValue(raw.date) ?? "",
    month: firstValue(raw.month) ?? "",
    page: firstValue(raw.page) ?? "1",
  });
  const filters = parsed.success ? parsed.data : attendanceListQuerySchema.parse({});
  const timezone = await getOrganizationTimezone();
  const dateFormat = await getOrganizationDateFormat();
  const weekStartsOn = await getOrganizationWeekStartsOn();
  const workDate = filters.date ?? getLocalWorkDate(new Date(), timezone);
  const month = filters.month ?? workDate.slice(0, 7);

  const viewer = await getEmployeeByUserId(access.user.id);
  const links = await listManagerLinks();
  const visibleIds = visibleAttendanceEmployeeIds(
    access.user,
    viewer?.id ?? null,
    links,
  );

  if (filters.employeeId && visibleIds && !visibleIds.has(filters.employeeId)) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You cannot view attendance for that employee."
        />
      </section>
    );
  }

  const [employees, departments, policy] = await Promise.all([
    listEmployeesForAttendanceScope(visibleIds, filters.departmentId),
    listActiveDepartments(),
    getDefaultAttendancePolicy(),
  ]);
  const scopedEmployees = employees.filter((employee) => {
    if (filters.employeeId && employee.id !== filters.employeeId) {
      return false;
    }
    if (!filters.q) {
      return true;
    }
    const haystack =
      `${employee.firstName} ${employee.lastName} ${employee.employeeCode}`.toLowerCase();
    return haystack.includes(filters.q.toLowerCase());
  });
  const records = await listAttendanceRecordsForEmployeesOnDate(
    scopedEmployees.map((employee) => employee.id),
    workDate,
  );
  const recordByEmployee = new Map(records.map((record) => [record.employeeId, record]));
  const weekOffDays = normalizeWeekOffDays(policy?.weekOffDays);
  const rows = scopedEmployees
    .map((employee) => {
      const record = recordByEmployee.get(employee.id);
      const status =
        record?.status ??
        (weekOffDays.includes(getLocalWeekday(workDate, policy?.timezone ?? timezone))
          ? "WEEK_OFF"
          : "PENDING");
      return {
        id: employee.id,
        employeeCode: employee.employeeCode,
        name: employeeDisplayName(employee),
        departmentName: employee.departmentName,
        status,
        worked: record?.totalWorkedMinutes ?? 0,
      };
    })
    .filter((row) => !filters.status || row.status === filters.status);

  const selectedEmployeeId = filters.employeeId ?? rows[0]?.id;
  const range = monthDateRange(month);
  const monthRecords = selectedEmployeeId
    ? await listAttendanceRecordsForRange(selectedEmployeeId, range.start, range.end)
    : [];
  const dayDetail = selectedEmployeeId
    ? await getAttendanceDayDetail(selectedEmployeeId, workDate)
    : null;

  function exportHref() {
    const params = new URLSearchParams();
    params.set("date", workDate);
    if (filters.departmentId) params.set("departmentId", filters.departmentId);
    if (filters.employeeId) params.set("employeeId", filters.employeeId);
    if (filters.status) params.set("status", filters.status);
    if (filters.q) params.set("q", filters.q);
    return `/api/attendance/export?${params.toString()}`;
  }

  return (
    <section className="space-y-6">
      <PageHeader
        title="Team Attendance"
        description="Review attendance for people you are allowed to manage."
        actions={
          <a
            href={exportHref()}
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
            name="date"
            defaultValue={workDate}
            aria-label="Work date"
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
        tableId="team-attendance"
        rows={rows}
        getRowKey={(row) => row.id}
        emptyTitle="No team attendance rows"
        emptyDescription="No employees matched the current team scope and filters."
        searchPlaceholder="Search employee"
        columns={[
          {
            key: "name",
            header: "Employee",
            hideable: false,
            render: (row) => (
              <Link href={`/attendance/team?employeeId=${row.id}&date=${workDate}&month=${month}`}>
                <PersonCell name={row.name} secondary={row.employeeCode} />
              </Link>
            ),
            searchValue: (row) => `${row.name} ${row.employeeCode}`,
            sortValue: (row) => row.name,
          },
          {
            key: "department",
            header: "Department",
            render: (row) => row.departmentName ?? "Not assigned",
            searchValue: (row) => row.departmentName ?? "",
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{attendanceStatusLabel(row.status)}</Badge>,
            searchValue: (row) => attendanceStatusLabel(row.status),
          },
          {
            key: "worked",
            header: "Worked",
            align: "right",
            render: (row) => formatDurationMinutes(row.worked),
            sortValue: (row) => row.worked,
          },
        ]}
      />
      {selectedEmployeeId ? (
        <>
          <AttendanceCalendar
            month={month}
            weekStartsOn={weekStartsOn}
            days={calendarDaysForMonth({
              month,
              lastDay: range.lastDay,
              timezone: policy?.timezone ?? timezone,
              weekOffDays: policy?.weekOffDays,
              records: monthRecords,
            })}
            selectedDate={workDate}
            basePath="/attendance/team"
            extraParams={{
              employeeId: selectedEmployeeId,
              departmentId: filters.departmentId,
              q: filters.q,
              status: filters.status,
            }}
          />
          {dayDetail ? (
            <AttendanceDayDetail
              workDate={workDate}
              timezone={policy?.timezone ?? timezone}
              status={dayDetail.record?.status}
              workedMinutes={dayDetail.record?.totalWorkedMinutes}
              sessions={dayDetail.sessions}
              breaks={dayDetail.breaks}
              dateFormat={dateFormat}
            />
          ) : null}
        </>
      ) : null}
    </section>
  );
}

export default function TeamAttendancePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TeamAttendanceContent searchParams={searchParams} />
    </Suspense>
  );
}
