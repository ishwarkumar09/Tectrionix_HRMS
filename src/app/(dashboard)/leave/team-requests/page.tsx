import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { LeaveRequestActions } from "@/components/leave/leave-request-actions";
import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { PersonCell } from "@/components/ui/avatar";
import { formatDate, formatDays } from "@/lib/format";
import { getOrganizationDateFormat } from "@/lib/organization";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { listLeaveRequests } from "@/db/queries/leave";
import { canReviewLeaveRequest, visibleLeaveEmployeeIds } from "@/lib/leave-access";
import { LEAVE_STATUSES, leaveStatusLabel } from "@/lib/leave-constants";
import { leaveRequestOverlapsRange } from "@/lib/leave-list-filters";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function TeamLeaveContent({ searchParams }: { searchParams: SearchParams }) {
  const access = await requirePageAccess([
    "leave.approve",
    "leave.read_team",
    "leave.read_all",
  ]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You can only review leave requests you are allowed to see."
        />
      </section>
    );
  }

  const raw = await searchParams;
  const status = firstValue(raw.status) ?? "";
  const leaveType = firstValue(raw.leaveType) ?? "";
  const from = firstValue(raw.from) ?? "";
  const to = firstValue(raw.to) ?? "";
  const validStatus = LEAVE_STATUSES.includes(status as (typeof LEAVE_STATUSES)[number])
    ? status
    : "";

  const viewer = await getEmployeeByUserId(access.user.id);
  const links = await listManagerLinks();
  const visibleIds = visibleLeaveEmployeeIds(
    access.user,
    viewer?.id ?? null,
    links,
  );
  const requests = await listLeaveRequests({ visibleIds });
  const leaveTypes = [...new Set(requests.map((row) => row.leaveTypeName))].sort();
  const filtered = requests.filter((row) => {
    if (validStatus && row.status !== validStatus) {
      return false;
    }
    if (leaveType && row.leaveTypeName !== leaveType) {
      return false;
    }
    return leaveRequestOverlapsRange(row.startDate, row.endDate, from || undefined, to || undefined);
  });
  const dateFormat = await getOrganizationDateFormat();

  return (
    <section className="space-y-6">
      <PageHeader
        title="Team Approvals"
        description="Review leave requests for people you are allowed to approve."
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
            {LEAVE_STATUSES.map((value) => (
              <option key={value} value={value}>
                {leaveStatusLabel(value)}
              </option>
            ))}
          </select>
          <select
            name="leaveType"
            defaultValue={leaveType}
            aria-label="Leave type"
            className={filterControlClassName}
          >
            <option value="">All leave types</option>
            {leaveTypes.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <input
            type="date"
            name="from"
            defaultValue={from}
            aria-label="From date"
            className={filterControlClassName}
          />
          <input
            type="date"
            name="to"
            defaultValue={to}
            aria-label="To date"
            className={filterControlClassName}
          />
          <button type="submit" className={buttonClassName({ variant: "secondary", className: "shrink-0" })}>
            Apply
          </button>
        </FilterBar>
      </form>
      <DataTable
        tableId="team-leave"
        rows={filtered}
        getRowKey={(row) => row.id}
        emptyTitle={requests.length === 0 ? "No leave requests" : "No matching leave requests"}
        emptyDescription={
          requests.length === 0
            ? "Team leave requests will appear here."
            : "Try a different status, leave type, or date range."
        }
        searchPlaceholder="Search employee, type, or reason"
        columns={[
          {
            key: "employee",
            header: "Employee",
            hideable: false,
            render: (row) => (
              <PersonCell name={employeeDisplayName(row)} secondary={row.employeeCode} />
            ),
            searchValue: (row) => `${employeeDisplayName(row)} ${row.employeeCode}`,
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
          {
            key: "duration",
            header: "Duration",
            align: "right",
            render: (row) => formatDays(Number(row.duration)),
            sortValue: (row) => Number(row.duration),
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{leaveStatusLabel(row.status)}</Badge>,
            searchValue: (row) => leaveStatusLabel(row.status),
          },
          {
            key: "reason",
            header: "Reason",
            render: (row) => (
              <div>
                <p>{row.reason}</p>
                {row.attachmentFileName ? (
                  <a
                    className="text-sm underline"
                    href={`/api/workforce-attachments/leave/${row.id}`}
                  >
                    {row.attachmentFileName}
                  </a>
                ) : null}
              </div>
            ),
            searchValue: (row) => row.reason,
          },
          {
            key: "actions",
            header: "Actions",
            sortable: false,
            render: (row) => (
              <LeaveRequestActions
                requestId={row.id}
                canReview={
                  (row.status === "PENDING" || row.status === "PENDING_HR") &&
                  canReviewLeaveRequest(
                    access.user,
                    row.employeeId,
                    row.userId,
                    viewer?.id ?? null,
                    links,
                  ) &&
                  (row.status !== "PENDING_HR" ||
                    hasPermission(access.user, "leave.read_all") ||
                    hasPermission(access.user, "leave.manage_policy"))
                }
                canCancel={false}
              />
            ),
          },
        ]}
      />
    </section>
  );
}

export default function TeamLeavePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TeamLeaveContent searchParams={searchParams} />
    </Suspense>
  );
}
