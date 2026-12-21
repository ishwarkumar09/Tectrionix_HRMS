import { Suspense } from "react";
import { LeaveApplyForm } from "@/components/leave/leave-apply-form";
import { LeaveRequestActions } from "@/components/leave/leave-request-actions";
import { EmptyState } from "@/components/ui/empty-state";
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
import { leaveStatusLabel, currentLeaveYear } from "@/lib/leave-constants";
import { getOrganizationTimezone } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";
import { ensureLeaveBalancesForEmployee } from "@/services/leave/balances";

async function MyLeaveContent() {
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
  const holidayDates = holidays
    .filter((holiday) => {
      if (holiday.isOptional) {
        return false;
      }
      if (holiday.scope === "DEPARTMENT") {
        return holiday.departmentId === employee.departmentId;
      }
      return true;
    })
    .map((holiday) => holiday.holidayDate);

  return (
    <section className="space-y-6">
      <PageHeader
        title="My Leave"
        description="Apply for leave and review balances, requests, and ledger entries."
      />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {balances.map((balance) => (
          <article key={balance.id} className="rounded-2xl border border-border bg-card p-5">
            <h2 className="text-sm font-medium text-muted">{balance.leaveTypeName}</h2>
            <p className="mt-2 text-2xl font-semibold">{Number(balance.available)}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Used {Number(balance.used)} of {Number(balance.accrued) + Number(balance.openingBalance)}
            </p>
          </article>
        ))}
      </div>
      <LeaveApplyForm
        balances={balances.map((balance) => ({
          leaveTypeId: balance.leaveTypeId,
          leaveTypeName: balance.leaveTypeName,
          available: Number(balance.available),
          halfDayAllowed: balance.halfDayAllowed,
        }))}
        weekOffDays={normalizeWeekOffDays(attendancePolicy?.weekOffDays)}
        holidayDates={holidayDates}
        timezone={attendancePolicy?.timezone ?? timezone}
      />
      {requests.length === 0 ? (
        <EmptyState
          title="No leave requests yet"
          description="Submitted requests will appear here."
        />
      ) : (
        <ul className="space-y-3">
          {requests.map((request) => (
            <li key={request.id} className="space-y-2 rounded-2xl border border-border bg-card p-5 text-sm">
              <p className="font-medium">
                {request.leaveTypeName} · {request.startDate} to {request.endDate}
              </p>
              <p className="text-muted-foreground">
                {leaveStatusLabel(request.status)} · {Number(request.duration)} day(s)
              </p>
              <p>{request.reason}</p>
              <LeaveRequestActions
                requestId={request.id}
                canReview={false}
                canCancel={
                  request.status === "PENDING" ||
                  (request.status === "APPROVED" && request.startDate >= today)
                }
              />
            </li>
          ))}
        </ul>
      )}
      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium text-muted">Balance ledger</h2>
        {transactions.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No ledger entries yet.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {transactions.map((entry) => (
              <li key={entry.id}>
                {entry.transactionType} · {Number(entry.amount)} · {entry.description ?? "—"}
              </li>
            ))}
          </ul>
        )}
      </article>
    </section>
  );
}

export default function MyLeavePage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading leave...</p>}>
      <MyLeaveContent />
    </Suspense>
  );
}
