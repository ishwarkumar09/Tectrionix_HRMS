import { Suspense } from "react";
import { LeaveCalendar } from "@/components/leave/leave-calendar";
import {
  HolidayCreateForm,
  LeaveApplyForm,
  LeaveCancelButton,
  LeaveReviewButtons,
} from "@/components/leave/leave-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { getEmployeeByUserId } from "@/db/queries/employees";
import {
  listApprovedLeaveInRange,
  listDirectReportIds,
  listEmployeeLeaveBalances,
  listHolidays,
  listLeaveRequests,
  listLeaveRequestsForEmployee,
  listLeaveTypesWithPolicy,
  listPendingLeaveDurations,
} from "@/db/queries/leave";
import { getLocalWorkDate } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import { formatLeaveDays, leaveStatusLabel } from "@/lib/leave";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";
import { endOfMonth, startOfMonth } from "@/lib/plan";
import { canManageLeave, ensureLeaveCatalog } from "@/services/leave";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function parseMonth(value: string | undefined, today: string) {
  return value && /^\d{4}-\d{2}$/.test(value) ? `${value}-01` : `${today.slice(0, 7)}-01`;
}

async function LeaveContent({ searchParams }: { searchParams: SearchParams }) {
  const access = await requirePageAccess();
  if (!access.allowed) {
    return null;
  }

  const raw = await searchParams;
  const [timezone, dateFormat] = await Promise.all([
    getOrganizationTimezone(),
    getOrganizationDateFormat(),
  ]);
  const today = getLocalWorkDate(new Date(), timezone);
  const month = parseMonth(firstValue(raw.month), today);
  const year = Number(today.slice(0, 4));
  await ensureLeaveCatalog(year);

  const employee = await getEmployeeByUserId(access.user.id);
  const manageAll = canManageLeave(access.user);
  const reportIds = employee ? await listDirectReportIds(employee.id) : [];
  const canReview = manageAll || reportIds.length > 0;

  const [types, holidays, balances, pendingByType, ownRequests, pendingRequests, calendarLeaves] =
    await Promise.all([
      listLeaveTypesWithPolicy(),
      listHolidays(),
      employee ? listEmployeeLeaveBalances(employee.id, year) : Promise.resolve([]),
      employee ? listPendingLeaveDurations(employee.id) : Promise.resolve(new Map<string, number>()),
      employee ? listLeaveRequestsForEmployee(employee.id) : Promise.resolve([]),
      canReview
        ? listLeaveRequests({
            statuses: ["PENDING"],
            employeeIds: manageAll ? undefined : reportIds,
          }).then((rows) => rows.filter((row) => row.userId !== access.user.id))
        : Promise.resolve([]),
      listApprovedLeaveInRange(startOfMonth(month), endOfMonth(month)),
    ]);

  const applyTypes = types.map((type) => {
    const balance = balances.find((row) => row.leaveTypeId === type.id);
    return {
      id: type.id,
      name: type.name,
      available: balance ? Number(balance.available) : Number(type.annualAllowance),
      pending: pendingByType.get(type.id) ?? 0,
      halfDayAllowed: type.halfDayAllowed,
      requiresReason: type.requiresReason,
    };
  });

  return (
    <section className="space-y-6">
      <PageHeader
        title="Leave"
        description="Apply for leave, track balances, and review team requests."
        actions={
          <>
            {employee ? <LeaveApplyForm types={applyTypes} holidays={holidays.filter((row) => !row.isOptional).map((row) => row.holidayDate)} /> : null}
            {manageAll ? <HolidayCreateForm /> : null}
          </>
        }
      />
      {!employee ? (
        <EmptyState
          title="No employee profile"
          description="Ask an administrator to link your account before you can apply for leave."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {balances.map((balance) => (
            <article key={balance.id} className="rounded-2xl border border-border bg-card p-5">
              <h2 className="text-sm font-medium text-muted">{balance.leaveTypeName}</h2>
              <p className="mt-2 text-lg font-semibold">{formatLeaveDays(Number(balance.available))}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Used {formatLeaveDays(Number(balance.used))}
                {(pendingByType.get(balance.leaveTypeId) ?? 0) > 0
                  ? ` · Pending ${formatLeaveDays(pendingByType.get(balance.leaveTypeId) ?? 0)}`
                  : ""}
              </p>
            </article>
          ))}
        </div>
      )}

      {canReview ? (
        <article className="space-y-3">
          <h2 className="text-sm font-medium text-muted">Pending approvals</h2>
          <DataTable
            tableId="pending-leave"
            rows={pendingRequests}
            getRowKey={(row) => row.id}
            emptyTitle="No pending requests"
            emptyDescription="New leave requests will appear here for review."
            searchPlaceholder="Search member or type"
            columns={[
              {
                key: "member",
                header: "Member",
                hideable: false,
                render: (row) => `${row.firstName} ${row.lastName}`,
                searchValue: (row) => `${row.firstName} ${row.lastName} ${row.employeeCode}`,
                sortValue: (row) => `${row.firstName} ${row.lastName}`,
              },
              {
                key: "type",
                header: "Type",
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
                render: (row) =>
                  `${formatLeaveDays(Number(row.duration))}${row.isHalfDay ? " · Half day" : ""}`,
              },
              {
                key: "reason",
                header: "Reason",
                render: (row) => row.reason,
                searchValue: (row) => row.reason,
              },
              {
                key: "actions",
                header: "Review",
                hideable: false,
                render: (row) => <LeaveReviewButtons requestId={row.id} />,
              },
            ]}
          />
        </article>
      ) : null}

      <LeaveCalendar
        month={month}
        today={today}
        dateFormat={dateFormat}
        leaves={calendarLeaves}
        holidays={holidays}
      />

      {employee ? (
        <article className="space-y-3">
          <h2 className="text-sm font-medium text-muted">My requests</h2>
          <DataTable
            tableId="my-leave"
            rows={ownRequests}
            getRowKey={(row) => row.id}
            emptyTitle="No leave requests yet"
            emptyDescription="Apply for leave to start your history."
            searchPlaceholder="Search type or status"
            columns={[
              {
                key: "type",
                header: "Type",
                hideable: false,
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
                render: (row) => formatLeaveDays(Number(row.duration)),
              },
              {
                key: "status",
                header: "Status",
                render: (row) => (
                  <Badge tone={row.status === "REJECTED" ? "danger" : row.status === "APPROVED" ? "strong" : "neutral"}>
                    {leaveStatusLabel(row.status)}
                  </Badge>
                ),
                searchValue: (row) => row.status,
              },
              {
                key: "reason",
                header: "Reason",
                render: (row) => row.reason,
                searchValue: (row) => row.reason,
              },
              {
                key: "actions",
                header: "Actions",
                hideable: false,
                render: (row) =>
                  row.status === "PENDING" ? <LeaveCancelButton requestId={row.id} /> : row.reviewComment || "—",
              },
            ]}
          />
        </article>
      ) : null}

      <article className="space-y-3">
        <h2 className="text-sm font-medium text-muted">Holidays</h2>
        <DataTable
          tableId="leave-holidays"
          rows={holidays}
          getRowKey={(row) => row.id}
          emptyTitle="No holidays yet"
          emptyDescription="Organization holidays are excluded from leave duration."
          searchPlaceholder="Search holiday"
          columns={[
            {
              key: "name",
              header: "Holiday",
              hideable: false,
              render: (row) => row.name,
              searchValue: (row) => row.name,
              sortValue: (row) => row.name,
            },
            {
              key: "date",
              header: "Date",
              render: (row) => formatDate(row.holidayDate, dateFormat),
              sortValue: (row) => row.holidayDate,
            },
          ]}
        />
      </article>
    </section>
  );
}

export default function LeavePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LeaveContent searchParams={searchParams} />
    </Suspense>
  );
}
