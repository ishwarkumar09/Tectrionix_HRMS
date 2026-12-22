import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { OvertimeRequestForm, OvertimeReview } from "@/components/workforce/workforce-forms";
import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { PersonCell } from "@/components/ui/avatar";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { listOvertimeRequests } from "@/db/queries/workforce";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { visibleAttendanceEmployeeIds } from "@/lib/attendance-scope";
import { canViewEmployee } from "@/lib/employee-access";
import { formatDate, formatDurationMinutes } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";
import { REQUEST_STATUSES, requestStatusLabel } from "@/lib/workforce-constants";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function OvertimeContent({ searchParams }: { searchParams: SearchParams }) {
  const access = await requirePageAccess([
    "attendance.read_self",
    "overtime.approve",
    "attendance.manage",
  ]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view overtime."
        />
      </section>
    );
  }

  const raw = await searchParams;
  const status = firstValue(raw.status) ?? "";
  const validStatus = REQUEST_STATUSES.includes(status as (typeof REQUEST_STATUSES)[number])
    ? status
    : "";
  const viewer = await getEmployeeByUserId(access.user.id);
  const links = await listManagerLinks();
  const visibleIds = visibleAttendanceEmployeeIds(access.user, viewer?.id ?? null, links);
  const dateFormat = await getOrganizationDateFormat();
  const timezone = await getOrganizationTimezone();
  const today = getLocalWorkDate(new Date(), timezone);
  const requests = await listOvertimeRequests({
    visibleIds:
      hasPermission(access.user, "attendance.manage") ||
      hasPermission(access.user, "attendance.read_all")
        ? null
        : visibleIds,
    status: validStatus || undefined,
  });

  return (
    <section className="space-y-6">
      <PageHeader
        title="Overtime"
        description="Request approval for recorded attendance overtime. Task time stays separate and is submitted on timesheets."
        actions={
          viewer && hasPermission(access.user, "attendance.read_self") ? (
            <OvertimeRequestForm defaultDate={today} />
          ) : null
        }
      />
      <form>
        <FilterBar>
          <select
            name="status"
            defaultValue={validStatus}
            aria-label="Status"
            className={filterControlClassName}
          >
            <option value="">All statuses</option>
            {REQUEST_STATUSES.map((value) => (
              <option key={value} value={value}>
                {requestStatusLabel(value)}
              </option>
            ))}
          </select>
          <button type="submit" className={buttonClassName({ variant: "secondary", className: "shrink-0" })}>
            Apply
          </button>
        </FilterBar>
      </form>
      <DataTable
        tableId="overtime-requests"
        rows={requests}
        getRowKey={(row) => row.id}
        emptyTitle="No overtime requests"
        emptyDescription="Overtime appears here after attendance records extra minutes and a request is submitted."
        searchPlaceholder="Search employee or reason"
        columns={[
          {
            key: "employee",
            header: "Employee",
            hideable: false,
            render: (row) => (
              <PersonCell name={`${row.firstName} ${row.lastName}`} secondary={row.employeeCode} />
            ),
            searchValue: (row) => `${row.firstName} ${row.lastName} ${row.reason}`,
          },
          {
            key: "date",
            header: "Work date",
            render: (row) => formatDate(row.workDate, dateFormat),
            sortValue: (row) => row.workDate,
          },
          {
            key: "minutes",
            header: "Minutes",
            align: "right",
            render: (row) => formatDurationMinutes(row.minutes),
            sortValue: (row) => row.minutes,
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{requestStatusLabel(row.status)}</Badge>,
          },
          { key: "reason", header: "Reason", render: (row) => row.reason, searchValue: (row) => row.reason },
          {
            key: "actions",
            header: "Actions",
            sortable: false,
            render: (row) =>
              row.status === "PENDING" &&
              (hasPermission(access.user, "attendance.manage") ||
                (hasPermission(access.user, "overtime.approve") &&
                  canViewEmployee(access.user, row.employeeId, viewer?.id ?? null, links))) ? (
                <OvertimeReview requestId={row.id} />
              ) : null,
          },
        ]}
      />
    </section>
  );
}

export default function OvertimePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OvertimeContent searchParams={searchParams} />
    </Suspense>
  );
}
