import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiCard } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import { PersonCell } from "@/components/ui/avatar";
import { listAttendanceReportRows } from "@/db/queries/reports";
import { getEmployeeByUserId, getEmployeeDetail } from "@/db/queries/employees";
import { listLeaveRequests } from "@/db/queries/leave";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";
import { attendanceStatusLabel } from "@/lib/attendance-constants";
import { formatDate } from "@/lib/format";
import { leaveStatusLabel } from "@/lib/leave-constants";

async function TeamContent() {
  const access = await requirePageAccess(["employees.read_team", "employees.read_all"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="Team workspace is available to managers and HR."
        />
      </section>
    );
  }

  const viewer = await getEmployeeByUserId(access.user.id);
  if (!viewer) {
    return (
      <section className="space-y-6">
        <PageHeader title="My Team" />
        <EmptyState
          title="No employee profile"
          description="Ask HR to link an employee record before opening the team workspace."
        />
      </section>
    );
  }

  const detail = await getEmployeeDetail(viewer.id);
  const reports = detail?.reports ?? [];
  const timezone = await getOrganizationTimezone();
  const dateFormat = await getOrganizationDateFormat();
  const today = getLocalWorkDate(new Date(), timezone);
  const reportIds = new Set(reports.map((report) => report.id));
  const [attendance, leave] = await Promise.all([
    reports.length
      ? listAttendanceReportRows({ from: today, to: today, visibleIds: reportIds })
      : Promise.resolve([]),
    listLeaveRequests({ visibleIds: reportIds, status: "PENDING" }),
  ]);
  const pendingLeave = leave;
  const present = attendance.filter((row) =>
    ["PRESENT", "LATE", "HALF_DAY"].includes(row.status),
  ).length;

  return (
    <section className="space-y-6">
      <PageHeader
        title="My Team"
        description="Direct reports, today's attendance, and pending leave in your reporting scope."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard label="Direct reports" value={String(reports.length)} />
        <KpiCard label="Present today" value={String(present)} />
        <KpiCard label="Pending leave" value={String(pendingLeave.length)} />
      </div>
      {reports.length === 0 ? (
        <EmptyState
          title="No direct reports"
          description="Employees who report to you will appear here."
        />
      ) : (
        <ul className="space-y-3">
          {reports.map((report) => {
            const todayRow = attendance.find((row) => row.employeeId === report.id);
            return (
              <li key={report.id} className="rounded-2xl border border-border bg-card p-4">
                <Link href={`/people/employees/${report.id}`} className="flex items-center justify-between gap-3">
                  <PersonCell
                    name={employeeDisplayName(report)}
                    secondary={report.employeeCode}
                  />
                  <Badge>
                    {todayRow
                      ? attendanceStatusLabel(todayRow.status)
                      : "No attendance yet"}
                  </Badge>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted">Pending leave</h2>
        {pendingLeave.length === 0 ? (
          <EmptyState
            title="No pending leave"
            description="Leave requests from your team will appear here."
          />
        ) : (
          <ul className="space-y-2 text-sm">
            {pendingLeave.map((request) => (
              <li key={request.id} className="rounded-2xl border border-border bg-card p-4">
                {employeeDisplayName(request)} · {request.leaveTypeName} ·{" "}
                {formatDate(request.startDate, dateFormat)} · {leaveStatusLabel(request.status)}
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="text-sm text-muted-foreground">
        Team attendance and leave approvals remain available from Time and Attendance and Leave.
        {" "}
        <Link href="/attendance/team" className="underline">
          Open team attendance
        </Link>
        {" · "}
        <Link href="/leave/team-requests" className="underline">
          Open leave approvals
        </Link>
      </p>
    </section>
  );
}

export default function TeamPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TeamContent />
    </Suspense>
  );
}
