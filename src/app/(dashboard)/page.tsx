import { Suspense } from "react";
import { AttendanceWidget } from "@/components/attendance/attendance-widget";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import {
  listEmployeeLeaveBalances,
  listHolidays,
  listLeaveRequests,
} from "@/db/queries/leave";
import { getOrganizationSettings } from "@/db/queries/organization";
import { listAssignedIssues } from "@/db/queries/projects";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { currentLeaveYear } from "@/lib/leave-constants";
import { getOrganizationTimezone } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { getCurrentUser } from "@/lib/session";
import { ensureLeaveBalancesForEmployee } from "@/services/leave/balances";

async function OverviewContent() {
  const user = await getCurrentUser();
  const settings = await getOrganizationSettings();

  if (!user) {
    return null;
  }

  return (
    <section className="space-y-6">
      <PageHeader
        title="Overview"
        description={`Signed in as ${user.email}. Live attendance, leave, and project metrics will appear here when those modules are available.`}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <article className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium text-muted">Account</h2>
          <dl className="mt-3 space-y-2 text-sm text-foreground">
            <div className="flex justify-between gap-4">
              <dt>Status</dt>
              <dd className="font-medium">{user.status}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>Roles</dt>
              <dd className="font-medium">
                {user.roles.length > 0 ? user.roles.join(", ") : "None assigned"}
              </dd>
            </div>
          </dl>
        </article>
        <article className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium text-muted">Organization</h2>
          <dl className="mt-3 space-y-2 text-sm text-foreground">
            <div className="flex justify-between gap-4">
              <dt>Name</dt>
              <dd className="font-medium">
                {settings?.organizationName ?? "Not configured"}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>Timezone</dt>
              <dd className="font-medium">
                {settings?.timezone ?? "Not configured"}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>Settings access</dt>
              <dd className="font-medium">
                {hasPermission(user, "settings.manage") ? "Allowed" : "Restricted"}
              </dd>
            </div>
          </dl>
        </article>
      </div>
      {hasPermission(user, "attendance.read_self") ? (
        <AttendanceWidget user={user} />
      ) : null}
      {hasPermission(user, "leave.read_self") ? (
        <LeaveOverview userId={user.id} />
      ) : null}
      {hasPermission(user, "issues.read") ? (
        <AssignedIssuesOverview userId={user.id} />
      ) : null}
      <EmptyState
        title="No operational metrics yet"
        description="Sprint and workload figures will use live database data in later phases. This overview does not show placeholder counts."
      />
    </section>
  );
}

async function LeaveOverview({ userId }: { userId: string }) {
  const employee = await getEmployeeByUserId(userId);
  if (!employee) {
    return null;
  }
  const timezone = await getOrganizationTimezone();
  const today = getLocalWorkDate(new Date(), timezone);
  await ensureLeaveBalancesForEmployee(employee.id, currentLeaveYear(today));
  const [balances, holidays, requests] = await Promise.all([
    listEmployeeLeaveBalances(employee.id, currentLeaveYear(today)),
    listHolidays(today),
    listLeaveRequests({ employeeId: employee.id, status: "APPROVED" }),
  ]);
  const upcomingLeave = requests.filter((request) => request.endDate >= today).slice(0, 3);
  const upcomingHolidays = holidays.slice(0, 3);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium text-muted">Leave balances</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {balances.map((balance) => (
            <li key={balance.id} className="flex justify-between gap-4">
              <span>{balance.leaveTypeName}</span>
              <span className="font-medium">{Number(balance.available)}</span>
            </li>
          ))}
        </ul>
      </article>
      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium text-muted">Upcoming leave and holidays</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {upcomingHolidays.map((holiday) => (
            <li key={holiday.id}>
              {holiday.holidayDate} · {holiday.name}
            </li>
          ))}
          {upcomingLeave.map((request) => (
            <li key={request.id}>
              {request.startDate} · {request.leaveTypeName}
            </li>
          ))}
          {upcomingHolidays.length === 0 && upcomingLeave.length === 0 ? (
            <li className="text-muted-foreground">Nothing upcoming.</li>
          ) : null}
        </ul>
      </article>
    </div>
  );
}

async function AssignedIssuesOverview({ userId }: { userId: string }) {
  const issues = await listAssignedIssues(userId);
  return (
    <article className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">Assigned issues</h2>
      {issues.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No assigned issues.</p>
      ) : (
        <ul className="mt-3 space-y-2 text-sm">
          {issues.slice(0, 5).map((issue) => (
            <li key={issue.id}>
              {issue.issueKey} · {issue.title}
              {issue.dueDate ? ` · Due ${issue.dueDate}` : ""}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export default function OverviewPage() {
  return (
    <Suspense
      fallback={<p className="text-sm text-muted">Loading overview...</p>}
    >
      <OverviewContent />
    </Suspense>
  );
}
