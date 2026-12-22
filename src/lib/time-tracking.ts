import { hasPermission } from "@/lib/permission-check";

export const TIME_ENTRY_EDIT_WINDOW_DAYS = 7;
export const MAX_MANUAL_DURATION_MINUTES = 24 * 60;

type AccessUser = {
  id: string;
  permissions: readonly string[];
  roles: readonly string[];
};

export function durationMinutesBetween(startedAt: Date, endedAt: Date) {
  const elapsedMs = endedAt.getTime() - startedAt.getTime();
  if (elapsedMs <= 0) {
    return 0;
  }
  return Math.max(1, Math.round(elapsedMs / 60000));
}

export function isPositiveDuration(minutes: number) {
  return Number.isInteger(minutes) && minutes >= 1 && minutes <= MAX_MANUAL_DURATION_MINUTES;
}

export function isWithinEditWindow(
  startedAt: Date,
  now: Date,
  windowDays = TIME_ENTRY_EDIT_WINDOW_DAYS,
) {
  const windowMs = windowDays * 24 * 60 * 60 * 1000;
  return now.getTime() - startedAt.getTime() <= windowMs;
}

export function isTimeAdmin(user: AccessUser) {
  return (
    user.roles.includes("SUPER_ADMIN") ||
    user.roles.includes("ADMIN") ||
    hasPermission(user, "employees.manage")
  );
}

export function canTrackOwnTime(user: AccessUser) {
  return hasPermission(user, "issues.update");
}

export function canViewTimeReports(user: AccessUser) {
  return hasPermission(user, "reports.read") || isTimeAdmin(user);
}

export function canEditTimeEntry(
  user: AccessUser,
  entry: {
    employeeUserId: string;
    startedAt: Date;
    status: string;
    timesheetId?: string | null;
  },
  now = new Date(),
) {
  if (entry.status === "VOIDED" || entry.status === "RUNNING") {
    return false;
  }
  if (entry.timesheetId) {
    return false;
  }
  if (isTimeAdmin(user) || user.roles.includes("MANAGER")) {
    return true;
  }
  return (
    entry.employeeUserId === user.id &&
    canTrackOwnTime(user) &&
    isWithinEditWindow(entry.startedAt, now)
  );
}

export function canVoidTimeEntry(
  user: AccessUser,
  entry: { employeeUserId: string; startedAt: Date; status: string },
  now = new Date(),
) {
  return canEditTimeEntry(user, entry, now);
}

export function checkoutBlockedByTimer(hasRunningTimer: boolean) {
  return hasRunningTimer;
}

export function formatElapsed(startedAt: Date, now = new Date()) {
  const totalSeconds = Math.max(0, Math.floor((now.getTime() - startedAt.getTime()) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function sumDurationMinutes(
  entries: Array<{ durationMinutes: number | null; status: string }>,
) {
  return entries.reduce((total, entry) => {
    if (entry.status !== "COMPLETED" || entry.durationMinutes == null) {
      return total;
    }
    return total + entry.durationMinutes;
  }, 0);
}
