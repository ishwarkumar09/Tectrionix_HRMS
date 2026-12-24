export const DEFAULT_WORK_START = "09:30:00";
export const DEFAULT_WORK_END = "18:30:00";
export const DEFAULT_GRACE_MINUTES = 15;
export const DEFAULT_REQUIRED_WORK_MINUTES = 480;

export function minutesBetween(start: Date, end: Date) {
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
}

export function localClockMinutes(instant: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(instant);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

export function clockToMinutes(value: string) {
  const [hours, minutes] = value.split(":").map((part) => Number(part));
  return (hours || 0) * 60 + (minutes || 0);
}

export function lateByMinutes(input: {
  checkInAt: Date;
  timezone: string;
  workStartTime: string;
  gracePeriodMinutes: number;
}) {
  const arrived = localClockMinutes(input.checkInAt, input.timezone);
  const allowed = clockToMinutes(input.workStartTime) + input.gracePeriodMinutes;
  return Math.max(0, arrived - allowed);
}

export function attendanceStatusLabel(status: string, checkedIn: boolean) {
  if (checkedIn) {
    return "Checked in";
  }
  if (status === "PRESENT") {
    return "Checked out";
  }
  if (status === "ON_LEAVE") {
    return "On leave";
  }
  if (status === "ABSENT") {
    return "Absent";
  }
  if (status === "HALF_DAY") {
    return "Half day";
  }
  return "Not checked in";
}

export function formatWorkedMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) {
    return `${rest}m`;
  }
  return `${hours}h ${rest}m`;
}
