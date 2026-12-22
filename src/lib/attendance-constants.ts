export const ATTENDANCE_STATUSES = [
  "PRESENT",
  "ABSENT",
  "LATE",
  "HALF_DAY",
  "ON_LEAVE",
  "HOLIDAY",
  "WEEK_OFF",
  "PENDING",
] as const;

export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  PRESENT: "Present",
  ABSENT: "Absent",
  LATE: "Late",
  HALF_DAY: "Half day",
  ON_LEAVE: "On leave",
  HOLIDAY: "Holiday",
  WEEK_OFF: "Week off",
  PENDING: "Pending",
};

export const CORRECTION_STATUSES = [
  "PENDING",
  "PENDING_HR",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const;

export type CorrectionStatus = (typeof CORRECTION_STATUSES)[number];

export const CORRECTION_STATUS_LABELS: Record<CorrectionStatus, string> = {
  PENDING: "Pending",
  PENDING_HR: "Pending HR",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

export function attendanceStatusLabel(status: string) {
  return (
    ATTENDANCE_STATUS_LABELS[status as AttendanceStatus] ?? status
  );
}

export function correctionStatusLabel(status: string) {
  return CORRECTION_STATUS_LABELS[status as CorrectionStatus] ?? status;
}
