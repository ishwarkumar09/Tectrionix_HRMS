import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { LeaveApplyForm } from "@/components/leave/leave-apply-form";
import { LeaveRequestActions } from "@/components/leave/leave-request-actions";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiCard } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import { getDefaultAttendancePolicy } from "@/db/queries/attendance";
import { getEmployeeByUserId } from "@/db/queries/employees";
import {
  listEmployeeLeaveBalances,
  listHolidays,
  listLeaveRequests,
  listLeaveTransactions,
} from "@/db/queries/leave";
import { normalizeWeekOffDays } from "@/lib/attendance-break-policy";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { LEAVE_STATUSES, leaveStatusLabel, currentLeaveYear } from "@/lib/leave-constants";
import { leaveRequestOverlapsRange } from "@/lib/leave-list-filters";
import { buttonClassName } from "@/components/ui/button";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { leaveTransactionLabel } from "@/lib/status-labels";
import { formatDate, formatDays } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";
import { ensureLeaveBalancesForEmployee } from "@/services/leave/balances";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function MyLeaveContent({ searchParams }: { searchParams: SearchParams }) {
  const access = await requirePageAccess(["leave.read_self", "leave.apply"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view your leave."
        />
      </section>
    );
  }

  const employee = await getEmployeeByUserId(access.user.id);
  if (!employee) {
    return (
      <section className="space-y-6">
        <PageHeader title="My Leave" />
        <EmptyState
          title="No employee profile yet"
          description="Ask HR to link an employee record before applying for leave."
        />
      </section>
    );
  }

  const timezone = await getOrganizationTimezone();
  const dateFormat = await getOrganizationDateFormat();
  const today = getLocalWorkDate(new Date(), timezone);
  const year = currentLeaveYear(today);
  await ensureLeaveBalancesForEmployee(employee.id, year);
  const [balances, requests, transactions, holidays, attendancePolicy] =
    await Promise.all([
      listEmployeeLeaveBalances(employee.id, year),
      listLeaveRequests({ employeeId: employee.id }),
      listLeaveTransactions(employee.id),
      listHolidays(`${year}-01-01`, `${year}-12-31`),
      getDefaultAttendancePolicy(),
    ]);
  const raw = await searchParams;
  const status = firstValue(raw.status) ?? "";
  const from = firstValue(raw.from) ?? "";
  const to = firstValue(raw.to) ?? "";
  const validStatus = LEAVE_STATUSES.includes(status as (typeof LEAVE_STATUSES)[number])
    ? status
    : "";
  const filteredRequests = requests.filter((row) => {
    if (validStatus && row.status !== validStatus) {
      return false;
    }
    return leaveRequestOverlapsRange(row.startDate, row.endDate, from || undefined, to || undefined);
  });
  const holidayDates = holidays
    .filter((holiday) => {
      if (holiday.isOptional) {
        return false;
      }
      if (holiday.scope === "DEPARTMENT") {
        return holiday.departmentId === employee.departmentId;
      }
      if (holiday.scope === "LOCATION") {
        return holiday.officeId === employee.officeId;
      }
      return true;
    })
    .map((holiday) => holiday.holidayDate);

  return (
    <section className="space-y-6">
      <PageHeader
        title="My Leave"
        description="Apply for leave and review balances, requests, and ledger entries."
        actions={
          <LeaveApplyForm
            balances={balances.map((balance) => ({
              leaveTypeId: balance.leaveTypeId,
              leaveTypeName: balance.leaveTypeName,
              available: Number(balance.available),
              halfDayAllowed: balance.halfDayAllowed,
              sandwichPolicy: balance.sandwichPolicy,
              requiresAttachment: balance.requiresAttachment,
            }))}
            weekOffDays={normalizeWeekOffDays(attendancePolicy?.weekOffDays)}
            holidayDates={holidayDates}
            timezone={attendancePolicy?.timezone ?? timezone}
          />
        }
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {balances.map((balance) => (
          <KpiCard
            key={balance.id}
            label={balance.leaveTypeName}
            value={Number(balance.available)}
            description={`Used ${Number(balance.used)} of ${Number(balance.accrued) + Number(balance.openingBalance)}`}
          />
        ))}
      </div>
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
        tableId="my-leave"
        rows={filteredRequests}
        getRowKey={(row) => row.id}
        emptyTitle={requests.length === 0 ? "No leave requests yet" : "No matching leave requests"}
        emptyDescription={
          requests.length === 0
            ? "Submitted requests will appear here."
            : "Try a different status or date range."
        }
        searchPlaceholder="Search leave type or reason"
        columns={[
          {
            key: "type",
            header: "Leave type",
            hideable: false,
            render: (row) => row.leaveTypeName,
            searchValue: (row) => `${row.leaveTypeName} ${row.reason}`,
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
                canReview={false}
                canCancel={
                  row.status === "PENDING" ||
                  row.status === "PENDING_HR" ||
                  (row.status === "APPROVED" && row.startDate >= today)
                }
              />
            ),
          },
        ]}
      />
      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium text-muted">Balance ledger</h2>
        {transactions.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No ledger entries yet.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {transactions.map((entry) => (
              <li key={entry.id}>
                {leaveTransactionLabel(entry.transactionType)} · {Number(entry.amount)} · {entry.description ?? "No description"}
              </li>
            ))}
          </ul>
        )}
      </article>
    </section>
  );
}

export default function MyLeavePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyLeaveContent searchParams={searchParams} />
    </Suspense>
  );
}
