import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { EmployeeHome } from "@/components/dashboard/employee-home";
import { BarChart, ChartCard, DonutChart, LineChart } from "@/components/ui/charts";
import { KpiCard } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { getRunningTimeEntry, listTimeEntries } from "@/db/queries/time-tracking";
import {
  listEmployeeLeaveBalances,
  listHolidays,
  listLeaveRequests,
} from "@/db/queries/leave";
import { getOrganizationSettings } from "@/db/queries/organization";
import { listAssignedIssues, listProjectsForUser } from "@/db/queries/projects";
import {
  listAttendanceReportRows,
  listHeadcountRows,
  listIssueReportRows,
} from "@/db/queries/reports";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { visibleAttendanceEmployeeIds } from "@/lib/attendance-scope";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { formatDate, formatDurationMinutes, formatNumber } from "@/lib/format";
import { currentLeaveYear } from "@/lib/leave-constants";
import { visibleLeaveEmployeeIds } from "@/lib/leave-access";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { isProjectAdmin } from "@/lib/project-access";
import { filterIssuesByVisibleProjects } from "@/lib/visible-assigned-issues";
import type { CurrentUser } from "@/lib/session";
import { canViewHrReports, canViewProjectReports } from "@/lib/report-access";
import { isOverdueIssue, presentAttendanceCount } from "@/lib/report-metrics";
import { employmentStatusLabel } from "@/lib/status-labels";
import { getCurrentUser } from "@/lib/session";
import { ensureLeaveBalancesForEmployee } from "@/services/leave/balances";

async function OverviewContent() {
  const user = await getCurrentUser();
  const settings = await getOrganizationSettings();

  if (!user) {
    return null;
  }

  const timezone = settings?.timezone ?? (await getOrganizationTimezone());
  const dateFormat = settings?.dateFormat ?? (await getOrganizationDateFormat());
  const today = getLocalWorkDate(new Date(), timezone);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Overview"
        description={`Your workday for ${formatDate(today, dateFormat)}. Check in, review assigned work, and see team activity in your permission scope.`}
      />

      <EmployeeHome user={user} />

      {hasPermission(user, "leave.read_self") ? (
        <LeaveOverview userId={user.id} today={today} dateFormat={dateFormat} />
      ) : null}
      {hasPermission(user, "issues.read") ? (
        <AssignedIssuesOverview userId={user.id} viewer={user} dateFormat={dateFormat} />
      ) : null}
      {hasPermission(user, "issues.read") ? <RunningTimerOverview userId={user.id} /> : null}

      {hasPermission(user, "reports.read") ? (
        <OperationalDashboard user={user} today={today} dateFormat={dateFormat} />
      ) : null}
    </section>
  );
}

async function OperationalDashboard({
  user,
  today,
  dateFormat,
}: {
  user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;
  today: string;
  dateFormat: string;
}) {
  const employee = await getEmployeeByUserId(user.id);
  const links = await listManagerLinks();
  const hrVisibleIds = visibleEmployeeIds(user, employee?.id ?? null, links);
  const attendanceVisibleIds = visibleAttendanceEmployeeIds(user, employee?.id ?? null, links);
  const leaveVisibleIds = visibleLeaveEmployeeIds(user, employee?.id ?? null, links);
  const projects = canViewProjectReports(user)
    ? await listProjectsForUser(user.id, isProjectAdmin(user))
    : [];
  const projectIds = projects.map((project) => project.id);
  const weekStart = shiftDate(today, -6);

  const [headcount, attendanceToday, attendanceWeek, issues, pendingLeave, holidays, timeEntries] =
    await Promise.all([
      canViewHrReports(user) ? listHeadcountRows({ visibleIds: hrVisibleIds }) : Promise.resolve([]),
      canViewHrReports(user)
        ? listAttendanceReportRows({ from: today, to: today, visibleIds: attendanceVisibleIds })
        : Promise.resolve([]),
      canViewHrReports(user)
        ? listAttendanceReportRows({ from: weekStart, to: today, visibleIds: attendanceVisibleIds })
        : Promise.resolve([]),
      canViewProjectReports(user) ? listIssueReportRows({ projectIds }) : Promise.resolve([]),
      canViewHrReports(user)
        ? listLeaveRequests({ status: "PENDING", visibleIds: leaveVisibleIds })
        : Promise.resolve([]),
      canViewHrReports(user) ? listHolidays(today) : Promise.resolve([]),
      hasPermission(user, "issues.read") && employee
        ? listTimeEntries({ employeeId: employee.id })
        : Promise.resolve([]),
    ]);

  const totalEmployees = headcount.reduce((sum, row) => sum + row.count, 0);
  const activeEmployees = headcount
    .filter((row) => row.status === "ACTIVE")
    .reduce((sum, row) => sum + row.count, 0);
  const onLeaveEmployees = headcount
    .filter((row) => row.status === "ON_LEAVE")
    .reduce((sum, row) => sum + row.count, 0);
  const presentToday = attendanceToday.filter((row) => presentAttendanceCount(row.status)).length;
  const attendancePercent =
    attendanceToday.length === 0 ? 0 : Math.round((presentToday / attendanceToday.length) * 100);
  const lateToday = attendanceToday.filter((row) => row.status === "LATE" || row.lateByMinutes > 0).length;
  const openIssues = issues.filter((issue) => issue.statusCategory !== "DONE");
  const completedIssues = issues.filter((issue) => issue.statusCategory === "DONE");
  const overdueIssues = issues.filter((issue) =>
    isOverdueIssue(issue.dueDate, today, issue.statusCategory),
  );
  const weekMinutes = timeEntries
    .filter((entry) => entry.status === "COMPLETED")
    .reduce((sum, entry) => sum + (entry.durationMinutes ?? 0), 0);

  const attendanceByDay = groupCount(
    attendanceWeek.filter((row) => presentAttendanceCount(row.status)),
    (row) => formatDate(row.workDate, dateFormat),
  );
  const issuesByStatus = groupCount(issues, (issue) => issue.statusName);
  const headcountByStatus = groupSum(headcount, (row) => employmentStatusLabel(row.status), (row) => row.count);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {canViewHrReports(user) ? (
          <>
            <KpiCard label="Total employees" value={totalEmployees} href="/people/employees" description="All statuses in your scope" />
            <KpiCard label="Active employees" value={activeEmployees} href="/people/employees" />
            <KpiCard label="Employees on leave" value={onLeaveEmployees} href="/leave/calendar" />
            <KpiCard
              label="Attendance today"
              value={`${formatNumber(attendancePercent)}%`}
              description={`${presentToday} present of ${attendanceToday.length} records`}
              href="/attendance/team"
            />
            <KpiCard label="Late arrivals" value={lateToday} href="/attendance/reports" />
            <KpiCard label="Pending leave" value={pendingLeave.length} href="/leave/team-requests" />
            <KpiCard
              label="Upcoming holidays"
              value={holidays.length}
              href="/leave/calendar"
              description={holidays[0] ? formatDate(holidays[0].holidayDate, dateFormat) : "None scheduled"}
            />
          </>
        ) : null}
        {canViewProjectReports(user) ? (
          <>
            <KpiCard label="Active projects" value={projects.length} href="/projects" />
            <KpiCard label="Open issues" value={openIssues.length} href="/projects" />
            <KpiCard label="Completed issues" value={completedIssues.length} href="/projects" />
            <KpiCard label="Overdue issues" value={overdueIssues.length} href="/reports?report=blocked-overdue" />
          </>
        ) : null}
        {hasPermission(user, "issues.read") ? (
          <KpiCard
            label="Your logged time"
            value={formatDurationMinutes(weekMinutes)}
            href="/time-tracking"
            description="Completed entries on your record"
          />
        ) : null}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        {canViewHrReports(user) ? (
          <ChartCard
            title="Present attendance, last 7 days"
            description="Present, late, and half-day records by work date."
            empty={attendanceByDay.length === 0}
          >
            <LineChart points={attendanceByDay} valueLabel="Present attendance" />
          </ChartCard>
        ) : null}
        {canViewHrReports(user) ? (
          <ChartCard title="Headcount by status" empty={headcountByStatus.length === 0}>
            <DonutChart points={headcountByStatus} />
          </ChartCard>
        ) : null}
        {canViewProjectReports(user) ? (
          <ChartCard title="Issues by status" empty={issuesByStatus.length === 0}>
            <BarChart points={issuesByStatus} />
          </ChartCard>
        ) : null}
      </div>

      {pendingLeave.length > 0 ? (
        <article className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium">Pending leave requests</h2>
            <Link href="/leave/team-requests" className="text-sm underline">
              Review
            </Link>
          </div>
          <ul className="mt-3 space-y-2 text-sm">
            {pendingLeave.slice(0, 5).map((request) => (
              <li key={request.id}>
                {request.firstName} {request.lastName} · {request.leaveTypeName} ·{" "}
                {formatDate(request.startDate, dateFormat)}
              </li>
            ))}
          </ul>
        </article>
      ) : null}
    </div>
  );
}

function shiftDate(isoDate: string, days: number) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function groupCount<T>(rows: T[], key: (row: T) => string) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const label = key(row);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts.entries()].map(([label, value]) => ({ label, value }));
}

function groupSum<T>(rows: T[], key: (row: T) => string, value: (row: T) => number) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const label = key(row);
    counts.set(label, (counts.get(label) ?? 0) + value(row));
  }
  return [...counts.entries()].map(([label, value]) => ({ label, value }));
}

async function LeaveOverview({
  userId,
  today,
  dateFormat,
}: {
  userId: string;
  today: string;
  dateFormat: string;
}) {
  const employee = await getEmployeeByUserId(userId);
  if (!employee) {
    return null;
  }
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
        {balances.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No leave balances yet.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {balances.map((balance) => (
              <li key={balance.id} className="flex justify-between gap-4">
                <span>{balance.leaveTypeName}</span>
                <span className="font-medium">{Number(balance.available)}</span>
              </li>
            ))}
          </ul>
        )}
      </article>
      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium text-muted">Upcoming leave and holidays</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {upcomingHolidays.map((holiday) => (
            <li key={holiday.id}>
              {formatDate(holiday.holidayDate, dateFormat)} · {holiday.name}
            </li>
          ))}
          {upcomingLeave.map((request) => (
            <li key={request.id}>
              {formatDate(request.startDate, dateFormat)} · {request.leaveTypeName}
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

async function RunningTimerOverview({ userId }: { userId: string }) {
  const employee = await getEmployeeByUserId(userId);
  if (!employee) {
    return null;
  }
  const running = await getRunningTimeEntry(employee.id);
  return (
    <article className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">Active task timer</h2>
      {running ? (
        <p className="mt-3 text-sm">
          {running.issueKey} · {running.issueTitle}
        </p>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">No timer is running.</p>
      )}
    </article>
  );
}

async function AssignedIssuesOverview({
  userId,
  viewer,
  dateFormat,
}: {
  userId: string;
  viewer: CurrentUser;
  dateFormat: string;
}) {
  const issues = await filterIssuesByVisibleProjects(
    await listAssignedIssues(userId),
    viewer,
  );
  return (
    <article className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">Assigned issues</h2>
      {issues.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No assigned issues.</p>
      ) : (
        <ul className="mt-3 space-y-2 text-sm">
          {issues.slice(0, 5).map((issue) => (
            <li key={issue.id}>
              <Link href={`/projects/${issue.projectId}?issue=${issue.id}`} className="underline">
                {issue.parentId ? "↳ " : ""}
                {issue.issueKey} · {issue.title}
              </Link>
              {issue.dueDate ? ` · Due ${formatDate(issue.dueDate, dateFormat)}` : ""}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export default function OverviewPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OverviewContent />
    </Suspense>
  );
}
