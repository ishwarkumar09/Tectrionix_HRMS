import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { TimesheetReview, TimesheetSubmitForm } from "@/components/workforce/workforce-forms";
import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { KpiCard } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import { PersonCell } from "@/components/ui/avatar";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import {
  getTimesheet,
  listTimeEntriesForPeriod,
  listTimesheets,
} from "@/db/queries/workforce";
import { getLocalWorkDate, zonedLocalToUtc } from "@/lib/attendance-dates";
import { canViewEmployee, visibleEmployeeIds } from "@/lib/employee-access";
import { formatDate, formatDurationMinutes } from "@/lib/format";
import {
  getOrganizationDateFormat,
  getOrganizationTimezone,
  getOrganizationWeekStartsOn,
} from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";
import { weekPeriod } from "@/lib/shift-resolution";
import { canTrackOwnTime } from "@/lib/time-tracking";
import { TIMESHEET_STATUSES, timesheetStatusLabel } from "@/lib/workforce-constants";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function TimesheetsContent({ searchParams }: { searchParams: SearchParams }) {
  const access = await requirePageAccess([
    "issues.update",
    "timesheets.approve",
    "employees.manage",
  ]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view timesheets."
        />
      </section>
    );
  }

  const raw = await searchParams;
  const status = firstValue(raw.status) ?? "";
  const validStatus = TIMESHEET_STATUSES.includes(status as (typeof TIMESHEET_STATUSES)[number])
    ? status
    : "";
  const timezone = await getOrganizationTimezone();
  const dateFormat = await getOrganizationDateFormat();
  const weekStartsOn = await getOrganizationWeekStartsOn();
  const today = getLocalWorkDate(new Date(), timezone);
  const selectedDate = firstValue(raw.date) || today;
  const period = weekPeriod(selectedDate, weekStartsOn);
  const employee = await getEmployeeByUserId(access.user.id);
  const links = await listManagerLinks();
  const visibleIds = visibleEmployeeIds(access.user, employee?.id ?? null, links);
  const canApprove =
    hasPermission(access.user, "timesheets.approve") ||
    hasPermission(access.user, "employees.manage");
  const from = zonedLocalToUtc(period.start, "00:00", timezone);
  const to = zonedLocalToUtc(period.end, "23:59", timezone);
  const [ownEntries, ownSheet, sheets] = await Promise.all([
    employee ? listTimeEntriesForPeriod(employee.id, from, to) : Promise.resolve([]),
    employee ? getTimesheet(employee.id, period.start, period.end) : Promise.resolve(null),
    canApprove
      ? listTimesheets({
          visibleIds: hasPermission(access.user, "employees.manage") ? null : visibleIds,
          status: validStatus || undefined,
        })
      : employee
        ? listTimesheets({ employeeId: employee.id, status: validStatus || undefined })
        : Promise.resolve([]),
  ]);
  const completedMinutes = ownEntries
    .filter((entry) => entry.status === "COMPLETED")
    .reduce((total, entry) => total + (entry.durationMinutes ?? 0), 0);
  const billableMinutes = ownEntries
    .filter((entry) => entry.status === "COMPLETED" && entry.billable)
    .reduce((total, entry) => total + (entry.durationMinutes ?? 0), 0);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Timesheets"
        description="Submit weekly task time for approval. Attendance minutes stay on the attendance record and are not copied into this timesheet."
        actions={
          employee && canTrackOwnTime(access.user) && ownSheet?.status !== "SUBMITTED" && ownSheet?.status !== "APPROVED" ? (
            <TimesheetSubmitForm periodStart={period.start} periodEnd={period.end} />
          ) : null
        }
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
          {canApprove ? (
            <select
              name="status"
              defaultValue={validStatus}
              aria-label="Status"
              className={filterControlClassName}
            >
              <option value="">All statuses</option>
              {TIMESHEET_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {timesheetStatusLabel(value)}
                </option>
              ))}
            </select>
          ) : null}
          <button type="submit" className={buttonClassName({ variant: "secondary", className: "shrink-0" })}>
            Apply
          </button>
        </FilterBar>
      </form>
      {employee ? (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <KpiCard label="Week" value={`${formatDate(period.start, dateFormat)} – ${formatDate(period.end, dateFormat)}`} />
            <KpiCard label="Completed task time" value={formatDurationMinutes(completedMinutes)} />
            <KpiCard
              label="Timesheet status"
              value={ownSheet ? timesheetStatusLabel(ownSheet.status) : "Not submitted"}
              description={`${formatDurationMinutes(billableMinutes)} billable`}
            />
          </div>
          <DataTable
            tableId="timesheet-entries"
            rows={ownEntries}
            getRowKey={(row) => row.id}
            emptyTitle="No task time this week"
            emptyDescription="Log time against assigned issues before submitting this timesheet."
            searchPlaceholder="Search entries"
            columns={[
              {
                key: "started",
                header: "Started",
                hideable: false,
                render: (row) => formatDate(row.startedAt.toISOString().slice(0, 10), dateFormat),
                sortValue: (row) => row.startedAt.toISOString(),
              },
              {
                key: "duration",
                header: "Duration",
                align: "right",
                render: (row) =>
                  row.durationMinutes != null ? formatDurationMinutes(row.durationMinutes) : "Running",
              },
              { key: "billable", header: "Billable", render: (row) => (row.billable ? "Yes" : "No") },
              { key: "status", header: "Status", render: (row) => row.status },
              { key: "description", header: "Description", render: (row) => row.description ?? "—" },
            ]}
          />
        </>
      ) : null}
      <DataTable
        tableId="timesheets"
        rows={sheets}
        getRowKey={(row) => row.id}
        emptyTitle="No timesheets yet"
        emptyDescription="Submitted weekly timesheets will appear here for review."
        searchPlaceholder="Search employee"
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
            key: "period",
            header: "Period",
            render: (row) =>
              `${formatDate(row.periodStart, dateFormat)} – ${formatDate(row.periodEnd, dateFormat)}`,
            sortValue: (row) => row.periodStart,
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{timesheetStatusLabel(row.status)}</Badge>,
          },
          {
            key: "actions",
            header: "Actions",
            sortable: false,
            render: (row) =>
              row.status === "SUBMITTED" &&
              canApprove &&
              (hasPermission(access.user, "employees.manage") ||
                canViewEmployee(access.user, row.employeeId, employee?.id ?? null, links)) ? (
                <TimesheetReview requestId={row.id} />
              ) : null,
          },
        ]}
      />
    </section>
  );
}

export default function TimesheetsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TimesheetsContent searchParams={searchParams} />
    </Suspense>
  );
}
