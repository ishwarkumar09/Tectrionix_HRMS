import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ShiftSwapForm, ShiftSwapReview } from "@/components/workforce/workforce-forms";
import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { PersonCell } from "@/components/ui/avatar";
import { getEmployeeByUserId, listEmployeeOptions, listManagerLinks } from "@/db/queries/employees";
import { listShiftSwapRequests } from "@/db/queries/workforce";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { employeeDisplayName, isLoginAllowedStatus, type EmploymentStatus } from "@/lib/hrms-constants";
import { formatDate } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";
import { REQUEST_STATUSES, requestStatusLabel } from "@/lib/workforce-constants";
import { visibleShiftEmployeeIds } from "@/lib/workforce-access";
import { canViewEmployee } from "@/lib/employee-access";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function ShiftRequestsContent({ searchParams }: { searchParams: SearchParams }) {
  const access = await requirePageAccess([
    "shifts.read_self",
    "shifts.approve",
    "shifts.manage",
  ]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view shift requests."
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
  const visibleIds = visibleShiftEmployeeIds(access.user, viewer?.id ?? null, links);
  const dateFormat = await getOrganizationDateFormat();
  const timezone = await getOrganizationTimezone();
  const today = getLocalWorkDate(new Date(), timezone);
  const [requests, employees] = await Promise.all([
    listShiftSwapRequests({
      visibleIds: hasPermission(access.user, "shifts.manage") ? null : visibleIds,
      status: validStatus || undefined,
    }),
    listEmployeeOptions(),
  ]);
  const swapTargets = employees
    .filter(
      (employee) =>
        employee.id !== viewer?.id &&
        isLoginAllowedStatus(employee.employmentStatus as EmploymentStatus),
    )
    .map((employee) => ({
      id: employee.id,
      label: `${employee.employeeCode} · ${employeeDisplayName(employee)}`,
    }));

  return (
    <section className="space-y-6">
      <PageHeader
        title="Shift Requests"
        description="Request a swap with another employee. Approved swaps update roster days only."
        actions={
          viewer && hasPermission(access.user, "shifts.read_self") ? (
            <ShiftSwapForm employees={swapTargets} defaultDate={today} />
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
        tableId="shift-swaps"
        rows={requests}
        getRowKey={(row) => row.id}
        emptyTitle="No shift requests"
        emptyDescription="Submitted swaps will appear here for review."
        searchPlaceholder="Search employee or reason"
        columns={[
          {
            key: "requester",
            header: "Requester",
            hideable: false,
            render: (row) => (
              <PersonCell
                name={`${row.requesterFirstName} ${row.requesterLastName}`}
                secondary={row.requesterCode}
              />
            ),
            searchValue: (row) =>
              `${row.requesterFirstName} ${row.requesterLastName} ${row.reason}`,
          },
          {
            key: "target",
            header: "Swap with",
            render: (row) => `${row.targetFirstName} ${row.targetLastName}`,
          },
          {
            key: "dates",
            header: "Dates",
            render: (row) =>
              `${formatDate(row.requesterDate, dateFormat)} ↔ ${formatDate(row.targetDate, dateFormat)}`,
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
              (hasPermission(access.user, "shifts.manage") ||
                (hasPermission(access.user, "shifts.approve") &&
                  canViewEmployee(
                    access.user,
                    row.requesterEmployeeId,
                    viewer?.id ?? null,
                    links,
                  ))) ? (
                <ShiftSwapReview requestId={row.id} />
              ) : null,
          },
        ]}
      />
    </section>
  );
}

export default function ShiftRequestsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ShiftRequestsContent searchParams={searchParams} />
    </Suspense>
  );
}
