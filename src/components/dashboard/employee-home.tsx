import Link from "next/link";
import { AttendanceWidget } from "@/components/attendance/attendance-widget";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { getEmployeeByUserId, getEmployeeDetail } from "@/db/queries/employees";
import { listAttendanceReportRows } from "@/db/queries/reports";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { getOrganizationTimezone } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { attendanceLabel } from "@/lib/status-labels";
import type { CurrentUser } from "@/lib/session";

export async function EmployeeHome({ user }: { user: CurrentUser }) {
  const employee = await getEmployeeByUserId(user.id);
  const detail = employee ? await getEmployeeDetail(employee.id) : null;
  const timezone = await getOrganizationTimezone();
  const today = getLocalWorkDate(new Date(), timezone);
  const reportIds = detail?.reports.map((report) => report.id) ?? [];
  const canSeeTeamAttendance =
    reportIds.length > 0 &&
    (hasPermission(user, "attendance.read_team") ||
      hasPermission(user, "attendance.read_all"));
  const teamAttendance = canSeeTeamAttendance
    ? await listAttendanceReportRows({
        from: today,
        to: today,
        visibleIds: new Set(reportIds),
      })
    : [];
  const attendanceByEmployee = new Map(
    teamAttendance.map((row) => [row.employeeId, row.status]),
  );

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.85fr)]">
      {hasPermission(user, "attendance.read_self") ? (
        <AttendanceWidget user={user} showProfile />
      ) : (
        <article className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium text-muted">Your profile</h2>
          <p className="mt-3 text-lg font-semibold">{user.name}</p>
        </article>
      )}

      <div className="space-y-4">
        <article className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium text-muted">Reporting to</h2>
          {detail?.manager ? (
            <Link
              href={`/people/employees/${detail.manager.id}`}
              className="mt-3 flex items-center gap-3"
            >
              <Avatar name={employeeDisplayName(detail.manager)} />
              <span>
                <span className="block text-sm font-medium">
                  {detail.manager.employeeCode} · {employeeDisplayName(detail.manager)}
                </span>
                <span className="block text-xs text-muted-foreground">Manager</span>
              </span>
            </Link>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">No manager assigned.</p>
          )}
        </article>

        <article className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-muted">Reportees</h2>
            {detail?.reports.length ? (
              <span className="text-xs text-muted-foreground">{detail.reports.length}</span>
            ) : null}
          </div>
          {detail?.reports.length ? (
            <ul className="mt-3 space-y-3">
              {detail.reports.slice(0, 6).map((report) => {
                const name = employeeDisplayName(report);
                const status = attendanceByEmployee.get(report.id);
                return (
                  <li key={report.id}>
                    <Link
                      href={`/people/employees/${report.id}`}
                      className="flex items-center justify-between gap-3"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Avatar name={name} size="sm" />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">
                            {report.employeeCode} · {name}
                          </span>
                        </span>
                      </span>
                      {canSeeTeamAttendance ? (
                        <Badge>{status ? attendanceLabel(status) : "Yet to check in"}</Badge>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">No direct reportees.</p>
          )}
        </article>
      </div>
    </div>
  );
}
