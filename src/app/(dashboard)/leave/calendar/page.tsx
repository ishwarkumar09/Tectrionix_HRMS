import { Suspense } from "react";
import { FilterBar } from "@/components/ui/filter-bar";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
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
import { getOrganizationTimezone } from "@/lib/organization";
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
            name="leaveTypeId"
            defaultValue={filters.leaveTypeId ?? ""}
            className="rounded-lg border border-input-border bg-input px-3 py-2 text-sm"
          >
            <option value="">All leave types</option>
            {types.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
          <button type="submit" className="rounded-lg border border-border px-3 py-2 text-sm">
            Apply
          </button>
        </FilterBar>
      </form>
      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium text-muted">Holidays</h2>
        {holidays.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No holidays this month.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {holidays.map((holiday) => (
              <li key={holiday.id}>
                {holiday.holidayDate} · {holiday.name}
                {holiday.isOptional ? " · Optional" : ""}
              </li>
            ))}
          </ul>
        )}
      </article>
      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium text-muted">Approved leave</h2>
        {filteredLeave.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No approved leave this month.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {filteredLeave.map((row) => (
              <li key={row.id}>
                {employeeDisplayName(row)} · {row.leaveTypeName} · {row.startDate} to {row.endDate}
              </li>
            ))}
          </ul>
        )}
      </article>
    </section>
  );
}

export default function LeaveCalendarPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading leave calendar...</p>}>
      <LeaveCalendarContent searchParams={searchParams} />
    </Suspense>
  );
}
