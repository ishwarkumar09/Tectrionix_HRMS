import {
  getLocalMinutes,
  parseTimeToMinutes,
} from "@/lib/attendance-dates";

export type AttendancePolicyRules = {
  timezone: string;
  workStartTime: string;
  workEndTime: string;
  gracePeriodMinutes: number;
  requiredWorkMinutes: number;
  halfDayThresholdMinutes?: number | null;
};

export type AttendanceSessionInterval = {
  checkInAt: Date;
  checkOutAt: Date | null;
};

export type AttendanceBreakInterval = {
  startAt: Date;
  endAt: Date | null;
  unpaid?: boolean;
};

export function sessionMinutes(
  checkInAt: Date,
  checkOutAt: Date | null,
  now = new Date(),
) {
  const end = checkOutAt ?? now;
  return Math.max(0, Math.floor((end.getTime() - checkInAt.getTime()) / 60000));
}

export function unpaidBreakMinutes(
  breaks: readonly AttendanceBreakInterval[],
  now = new Date(),
) {
  return breaks.reduce((total, item) => {
    if (item.unpaid === false) {
      return total;
    }
    return total + sessionMinutes(item.startAt, item.endAt, now);
  }, 0);
}

export function netWorkedMinutes(
  sessions: readonly AttendanceSessionInterval[],
  breaks: readonly AttendanceBreakInterval[] = [],
  now = new Date(),
) {
  const sessionTotal = sessions.reduce(
    (total, session) =>
      total + sessionMinutes(session.checkInAt, session.checkOutAt, now),
    0,
  );
  return Math.max(0, sessionTotal - unpaidBreakMinutes(breaks, now));
}

export function lateByMinutes(
  checkInAt: Date,
  policy: AttendancePolicyRules,
) {
  const localMinutes = getLocalMinutes(checkInAt, policy.timezone);
  const startMinutes = parseTimeToMinutes(policy.workStartTime);
  const lateThreshold = startMinutes + policy.gracePeriodMinutes;
  if (localMinutes <= lateThreshold) {
    return 0;
  }
  return localMinutes - startMinutes;
}

export function earlyLeaveByMinutes(
  checkOutAt: Date,
  policy: AttendancePolicyRules,
) {
  const localMinutes = getLocalMinutes(checkOutAt, policy.timezone);
  const endMinutes = parseTimeToMinutes(policy.workEndTime);
  return Math.max(0, endMinutes - localMinutes);
}

export function halfDayThresholdMinutes(policy: {
  requiredWorkMinutes: number;
  halfDayThresholdMinutes?: number | null;
}) {
  return policy.halfDayThresholdMinutes ?? Math.floor(policy.requiredWorkMinutes / 2);
}

export function resolveAttendanceStatus(input: {
  lateByMinutes: number;
  totalWorkedMinutes: number;
  requiredWorkMinutes: number;
  halfDayThresholdMinutes?: number | null;
  checkedOut: boolean;
}) {
  const threshold =
    input.halfDayThresholdMinutes ?? Math.floor(input.requiredWorkMinutes / 2);
  if (input.checkedOut && input.totalWorkedMinutes < threshold) {
    return "HALF_DAY";
  }
  if (input.lateByMinutes > 0) {
    return "LATE";
  }
  return input.checkedOut || input.totalWorkedMinutes > 0 ? "PRESENT" : "PENDING";
}

export function canCheckIn(hasOpenSession: boolean) {
  return !hasOpenSession;
}

export function canCheckOut(
  hasOpenSession: boolean,
  hasOpenBreak: boolean,
  requireEndBreakBeforeCheckout = true,
) {
  if (!hasOpenSession) {
    return false;
  }
  return requireEndBreakBeforeCheckout ? !hasOpenBreak : true;
}

export function canStartBreak(hasOpenSession: boolean, hasOpenBreak: boolean) {
  return hasOpenSession && !hasOpenBreak;
}

export function canEndBreak(hasOpenBreak: boolean) {
  return hasOpenBreak;
}
