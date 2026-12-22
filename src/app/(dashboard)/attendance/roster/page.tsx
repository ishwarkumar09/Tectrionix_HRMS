import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { RosterAssignForm } from "@/components/workforce/workforce-forms";
import { buttonClassName } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { PersonCell } from "@/components/ui/avatar";
import { listEmployeesForAttendanceScope } from "@/db/queries/attendance";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { listRosterDays, listShifts } from "@/db/queries/workforce";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { eachDate } from "@/lib/leave-calculations";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { formatDate } from "@/lib/format";
import {
  getOrganizationDateFormat,
  getOrganizationTimezone,
  getOrganizationWeekStartsOn,
} from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";
import { weekPeriod } from "@/lib/shift-resolution";
import { visibleShiftEmployeeIds } from "@/lib/workforce-access";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function RosterContent({ searchParams }: { searchParams: SearchParams }) {
  const access = await requirePageAccess([
    "shifts.read_self",
    "shifts.read_team",
    "shifts.manage",
  ]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view the roster."
        />
      </section>
    );
  }

  const raw = await searchParams;
  const timezone = await getOrganizationTimezone();
  const dateFormat = await getOrganizationDateFormat();
  const weekStartsOn = await getOrganizationWeekStartsOn();
  const today = getLocalWorkDate(new Date(), timezone);
  const selectedDate = firstValue(raw.date) || today;
  const period = weekPeriod(selectedDate, weekStartsOn);
  const viewer = await getEmployeeByUserId(access.user.id);
  const links = await listManagerLinks();
  const visibleIds = visibleShiftEmployeeIds(access.user, viewer?.id ?? null, links);
  const canManage = hasPermission(access.user, "shifts.manage");
  const [employees, shifts, roster] = await Promise.all([
    listEmployeesForAttendanceScope(visibleIds),
    listShifts(true),
    listRosterDays(period.start, period.end, visibleIds ? [...visibleIds] : undefined),
  ]);
  const days = eachDate(period.start, period.end);
  const rosterByKey = new Map(roster.map((row) => [`${row.employeeId}:${row.workDate}`, row]));

  return (
    <section className="space-y-6">
      <PageHeader
        title="Roster"
        description="Roster days override standing shift assignments for that date only. Attendance and approved leave stay unchanged until a person checks in."
      />
      <form>
        <FilterBar>
          <input
            type="date"
            name="date"
            defaultValue={selectedDate}
            aria-label="Week containing"
            className={filterControlClassName}
          />
          <button type="submit" className={buttonClassName({ variant: "secondary", className: "shrink-0" })}>
            Apply
          </button>
        </FilterBar>
      </form>
      {canManage ? (
        <RosterAssignForm
          defaultDate={selectedDate}
          employees={employees.map((employee) => ({
            id: employee.id,
            label: `${employee.employeeCode} · ${employeeDisplayName(employee)}`,
          }))}
          shifts={shifts.map((shift) => ({ id: shift.id, label: `${shift.code} · ${shift.name}` }))}
        />
      ) : null}
      <ul className="space-y-3 md:hidden">
        {employees.length === 0 ? (
          <li className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
            No employees are visible for this roster.
          </li>
        ) : (
          employees.map((employee) => (
            <li key={employee.id} className="rounded-2xl border border-border bg-card p-4 text-sm">
              <PersonCell name={employeeDisplayName(employee)} secondary={employee.employeeCode} />
              <dl className="mt-3 space-y-2">
                {days.map((day) => {
                  const cell = rosterByKey.get(`${employee.id}:${day}`);
                  return (
                    <div key={day} className="flex items-start justify-between gap-3">
                      <dt className="text-muted-foreground">{formatDate(day, dateFormat)}</dt>
                      <dd className="text-right text-foreground">
                        {cell ? `${cell.shiftCode} · ${cell.startTime.slice(0, 5)}` : "Assigned shift"}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </li>
          ))
        )}
      </ul>
      <div className="hidden overflow-x-auto rounded-2xl border border-border bg-card md:block">
        <table className="min-w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="px-4 py-3 font-medium">Employee</th>
              {days.map((day) => (
                <th key={day} className="px-4 py-3 font-medium">
                  {formatDate(day, dateFormat)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {employees.length === 0 ? (
              <tr>
                <td className="px-4 py-8 text-muted-foreground" colSpan={days.length + 1}>
                  No employees are visible for this roster.
                </td>
              </tr>
            ) : (
              employees.map((employee) => (
                <tr key={employee.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <PersonCell name={employeeDisplayName(employee)} secondary={employee.employeeCode} />
                  </td>
                  {days.map((day) => {
                    const cell = rosterByKey.get(`${employee.id}:${day}`);
                    return (
                      <td key={day} className="px-4 py-3 text-muted-foreground">
                        {cell ? `${cell.shiftCode} · ${cell.startTime.slice(0, 5)}` : "Assigned shift"}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <DataTable
        tableId="roster-days"
        rows={roster}
        getRowKey={(row) => row.id}
        emptyTitle="No roster overrides this week"
        emptyDescription="Standing shift assignments apply until a roster day is saved."
        searchPlaceholder="Search roster"
        columns={[
          {
            key: "employee",
            header: "Employee",
            hideable: false,
            render: (row) => (
              <PersonCell name={`${row.firstName} ${row.lastName}`} secondary={row.employeeCode} />
            ),
            searchValue: (row) => `${row.firstName} ${row.lastName} ${row.employeeCode}`,
          },
          {
            key: "date",
            header: "Date",
            render: (row) => formatDate(row.workDate, dateFormat),
            sortValue: (row) => row.workDate,
          },
          {
            key: "shift",
            header: "Shift",
            render: (row) => `${row.shiftCode} · ${row.startTime.slice(0, 5)}–${row.endTime.slice(0, 5)}`,
          },
          { key: "notes", header: "Notes", render: (row) => row.notes ?? "—" },
        ]}
      />
    </section>
  );
}

export default function RosterPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RosterContent searchParams={searchParams} />
    </Suspense>
  );
}
