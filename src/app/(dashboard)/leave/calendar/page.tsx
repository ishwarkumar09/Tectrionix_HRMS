import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { buttonClassName } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PersonCell } from "@/components/ui/avatar";
import { listActiveDepartments } from "@/db/queries/departments";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import {
  listApprovedLeaveInRange,
  listHolidays,
  listLeaveTypes,
} from "@/db/queries/leave";
import { monthDateRange } from "@/lib/attendance-dates";
import { visibleLeaveEmployeeIds } from "@/lib/leave-access";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { formatDate } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { requirePageAccess } from "@/lib/page-access";
import { leaveCalendarQuerySchema } from "@/lib/validators/leave";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function LeaveCalendarContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const access = await requirePageAccess([
    "leave.read_self",
    "leave.read_team",
    "leave.read_all",
  ]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view the leave calendar."
        />
      </section>
    );
  }

  const raw = await searchParams;
  const parsed = leaveCalendarQuerySchema.safeParse({
    month: firstValue(raw.month) ?? "",
    departmentId: firstValue(raw.departmentId) ?? "",
    leaveTypeId: firstValue(raw.leaveTypeId) ?? "",
  });
  const filters = parsed.success ? parsed.data : leaveCalendarQuerySchema.parse({});
  const timezone = await getOrganizationTimezone();
  const dateFormat = await getOrganizationDateFormat();
  const month = filters.month ?? getLocalWorkDate(new Date(), timezone).slice(0, 7);
  const range = monthDateRange(month);
  const viewer = await getEmployeeByUserId(access.user.id);
  const links = await listManagerLinks();
  const visibleIds = visibleLeaveEmployeeIds(
    access.user,
    viewer?.id ?? null,
    links,
  );
  const [leaveRows, holidays, departments, types] = await Promise.all([
    listApprovedLeaveInRange(range.start, range.end, visibleIds),
    listHolidays(range.start, range.end),
    listActiveDepartments(),
    listLeaveTypes(true),
  ]);
  const filteredLeave = leaveRows.filter((row) => {
    if (filters.departmentId && row.departmentId !== filters.departmentId) {
      return false;
    }
    if (filters.leaveTypeId && row.leaveTypeId !== filters.leaveTypeId) {
      return false;
    }
    return true;
  });

  return (
    <section className="space-y-6">
      <PageHeader
        title="Leave Calendar"
        description="Approved leave and holidays for your permitted scope. Leave reasons stay hidden here."
      />
      <form>
        <FilterBar>
          <input
            type="month"
            name="month"
            defaultValue={month}
            aria-label="Month"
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
            name="leaveTypeId"
            defaultValue={filters.leaveTypeId ?? ""}
            aria-label="Leave type"
            className={filterControlClassName}
          >
            <option value="">All leave types</option>
            {types.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
          <button type="submit" className={buttonClassName({ variant: "secondary", className: "shrink-0" })}>
            Apply
          </button>
        </FilterBar>
      </form>
      <DataTable
        tableId="leave-calendar-holidays"
        rows={holidays}
        getRowKey={(row) => row.id}
        emptyTitle="No holidays this month"
        emptyDescription="Configured holidays for the selected month will appear here."
        searchPlaceholder="Search holidays"
        columns={[
          {
            key: "date",
            header: "Date",
            render: (row) => formatDate(row.holidayDate, dateFormat),
            sortValue: (row) => row.holidayDate,
          },
          {
            key: "name",
            header: "Holiday",
            hideable: false,
            render: (row) => row.name,
            searchValue: (row) => row.name,
          },
          {
            key: "optional",
            header: "Type",
            render: (row) => (row.isOptional ? "Optional" : "Mandatory"),
          },
        ]}
      />
      <DataTable
        tableId="leave-calendar-leave"
        rows={filteredLeave}
        getRowKey={(row) => row.id}
        emptyTitle="No approved leave this month"
        emptyDescription="Approved leave in your permitted scope will appear here."
        searchPlaceholder="Search employee or leave type"
        columns={[
          {
            key: "employee",
            header: "Employee",
            hideable: false,
            render: (row) => <PersonCell name={employeeDisplayName(row)} />,
            searchValue: (row) => employeeDisplayName(row),
            sortValue: (row) => employeeDisplayName(row),
          },
          {
            key: "type",
            header: "Leave type",
            render: (row) => row.leaveTypeName,
            searchValue: (row) => row.leaveTypeName,
          },
          {
            key: "dates",
            header: "Dates",
            render: (row) =>
              `${formatDate(row.startDate, dateFormat)} – ${formatDate(row.endDate, dateFormat)}`,
            sortValue: (row) => row.startDate,
          },
        ]}
      />
    </section>
  );
}

export default function LeaveCalendarPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LeaveCalendarContent searchParams={searchParams} />
    </Suspense>
  );
}
