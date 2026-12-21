import { AttendanceActions } from "@/components/attendance/attendance-actions";
import { getTodayAttendanceSnapshot } from "@/db/queries/attendance";
import { getEmployeeByUserId } from "@/db/queries/employees";
import {
  isUnpaidBreakType,
  normalizeBreakPolicy,
} from "@/lib/attendance-break-policy";
import {
  netWorkedMinutes,
  sessionMinutes,
} from "@/lib/attendance-calculations";
import { formatMinutes } from "@/lib/attendance-dates";
import { formatInOrganizationTimezone } from "@/lib/organization-format";
import type { CurrentUser } from "@/lib/session";

export async function AttendanceWidget({ user }: { user: CurrentUser }) {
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

  const state = snapshot.openBreak
    ? "ON_BREAK"
    : snapshot.openSession
      ? "WORKING"
      : snapshot.record?.lastCheckOutAt
        ? "CHECKED_OUT"
        : "NOT_CHECKED_IN";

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

  return (
    <article className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">Today&apos;s attendance</h2>
      <dl className="mt-3 space-y-2 text-sm">
        <div className="flex justify-between gap-4">
          <dt>State</dt>
          <dd className="font-medium">{state.replaceAll("_", " ")}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>Work date</dt>
          <dd className="font-medium">{snapshot.workDate}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>Check-in</dt>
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
        <div className="flex justify-between gap-4">
          <dt>Worked</dt>
          <dd className="font-medium">{formatMinutes(liveWorked)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>Break</dt>
          <dd className="font-medium">{formatMinutes(liveBreak)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>Expected end</dt>
          <dd className="font-medium">{snapshot.policy.workEndTime.slice(0, 5)}</dd>
        </div>
      </dl>
      <div className="mt-4">
        <AttendanceActions state={state} />
      </div>
    </article>
  );
}
