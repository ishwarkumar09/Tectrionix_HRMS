import { AttendanceActions } from "@/components/attendance/attendance-actions";
import { LiveClock } from "@/components/attendance/live-clock";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { getTodayAttendanceSnapshot } from "@/db/queries/attendance";
import { getEmployeeByUserId, getEmployeeDetail } from "@/db/queries/employees";
import { attendanceUiState } from "@/lib/attendance-state";
import {
  isUnpaidBreakType,
  normalizeBreakPolicy,
} from "@/lib/attendance-break-policy";
import {
  netWorkedMinutes,
  sessionMinutes,
} from "@/lib/attendance-calculations";
import { formatDate, formatDurationMinutes } from "@/lib/format";
import { getOrganizationDateFormat } from "@/lib/organization";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { formatInOrganizationTimezone } from "@/lib/organization-format";
import { attendanceStateLabel, employmentStatusLabel } from "@/lib/status-labels";
import { workModeLabel } from "@/lib/workforce-constants";
import type { CurrentUser } from "@/lib/session";

export async function AttendanceWidget({
  user,
  showProfile = false,
}: {
  user: CurrentUser;
  showProfile?: boolean;
}) {
  const employee = await getEmployeeByUserId(user.id);
  if (!employee) {
    return (
      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium text-muted">Today&apos;s attendance</h2>
        <p className="mt-3 text-sm text-muted-foreground">
          No employee profile is linked to this account.
        </p>
      </article>
    );
  }

  const snapshot = await getTodayAttendanceSnapshot(employee.id);
  const dateFormat = await getOrganizationDateFormat();
  if (!snapshot) {
    return (
      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium text-muted">Today&apos;s attendance</h2>
        <p className="mt-3 text-sm text-muted-foreground">
          No attendance policy is assigned yet.
        </p>
      </article>
    );
  }

  const detail = showProfile ? await getEmployeeDetail(employee.id) : null;
  const state = attendanceUiState(snapshot);
  const breakPolicy = normalizeBreakPolicy(snapshot.policy.breakPolicy);
  const liveWorked = netWorkedMinutes(
    snapshot.sessions.map((session) => ({
      checkInAt: session.checkInAt,
      checkOutAt: session.checkOutAt,
    })),
    snapshot.breaks.map((item) => ({
      startAt: item.startAt,
      endAt: item.endAt,
      unpaid: isUnpaidBreakType(item.breakType, breakPolicy),
    })),
  );
  const liveBreak = snapshot.breaks.reduce(
    (total, item) => total + sessionMinutes(item.startAt, item.endAt),
    0,
  );
  const displayName = employeeDisplayName(employee);

  return (
    <article className="rounded-2xl border border-border bg-card p-5">
      {showProfile ? (
        <div className="flex items-start gap-4">
          <Avatar name={displayName} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold text-foreground">{displayName}</p>
            <p className="truncate text-sm text-muted-foreground">
              {employee.employeeCode}
              {detail?.designation?.name ? ` · ${detail.designation.name}` : ""}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge>{employmentStatusLabel(employee.employmentStatus)}</Badge>
              <Badge tone={state === "WORKING" ? "strong" : "neutral"}>
                {attendanceStateLabel(state)}
              </Badge>
            </div>
          </div>
        </div>
      ) : (
        <h2 className="text-sm font-medium text-muted">Today&apos;s attendance</h2>
      )}

      <div className={showProfile ? "mt-5" : "mt-3"}>
        <p className="text-xs font-medium uppercase tracking-wide text-muted">Current time</p>
        <LiveClock
          timezone={snapshot.policy.timezone}
          className="mt-1 font-mono text-3xl font-semibold tracking-tight text-foreground"
        />
      </div>
      <div className="mt-4">
        <AttendanceActions state={state} />
      </div>

      <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
        {showProfile ? null : (
          <div className="flex justify-between gap-4 sm:block">
            <dt className="text-muted-foreground">State</dt>
            <dd className="font-medium">{attendanceStateLabel(state)}</dd>
          </div>
        )}
        <div className="flex justify-between gap-4 sm:block">
          <dt className="text-muted-foreground">Work date</dt>
          <dd className="font-medium">{formatDate(snapshot.workDate, dateFormat)}</dd>
        </div>
        <div className="flex justify-between gap-4 sm:block">
          <dt className="text-muted-foreground">Check-in</dt>
          <dd className="font-medium">
            {snapshot.record?.firstCheckInAt
              ? formatInOrganizationTimezone(
                  snapshot.record.firstCheckInAt,
                  snapshot.policy.timezone,
                  { hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
                )
              : "Not checked in"}
          </dd>
        </div>
        <div className="flex justify-between gap-4 sm:block">
          <dt className="text-muted-foreground">Worked</dt>
          <dd className="font-medium">{formatDurationMinutes(liveWorked)}</dd>
        </div>
        <div className="flex justify-between gap-4 sm:block">
          <dt className="text-muted-foreground">Break</dt>
          <dd className="font-medium">{formatDurationMinutes(liveBreak)}</dd>
        </div>
        <div className="flex justify-between gap-4 sm:block">
          <dt className="text-muted-foreground">Expected end</dt>
          <dd className="font-medium">{snapshot.policy.workEndTime.slice(0, 5)}</dd>
        </div>
        <div className="flex justify-between gap-4 sm:block">
          <dt className="text-muted-foreground">Shift</dt>
          <dd className="font-medium">
            {snapshot.shift ? `${snapshot.shift.name} · ${snapshot.shift.startTime.slice(0, 5)}–${snapshot.shift.endTime.slice(0, 5)}` : "Policy hours"}
          </dd>
        </div>
        {snapshot.record?.workMode ? (
          <div className="flex justify-between gap-4 sm:block">
            <dt className="text-muted-foreground">Work mode</dt>
            <dd className="font-medium">{workModeLabel(snapshot.record.workMode)}</dd>
          </div>
        ) : null}
        {typeof snapshot.record?.overtimeMinutes === "number" && snapshot.record.overtimeMinutes > 0 ? (
          <div className="flex justify-between gap-4 sm:block">
            <dt className="text-muted-foreground">Overtime</dt>
            <dd className="font-medium">{formatDurationMinutes(snapshot.record.overtimeMinutes)}</dd>
          </div>
        ) : null}
      </dl>
    </article>
  );
}
