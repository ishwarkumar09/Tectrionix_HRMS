export const LEAVE_STATUSES = [
  "PENDING",
  "PENDING_HR",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const;

export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export const LEAVE_STATUS_LABELS: Record<LeaveStatus, string> = {
  PENDING: "Pending",
  PENDING_HR: "Pending HR",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

export const ACCRUAL_TYPES = ["ANNUAL", "MONTHLY", "NONE"] as const;
export type AccrualType = (typeof ACCRUAL_TYPES)[number];

export const HALF_DAY_PERIODS = ["FIRST_HALF", "SECOND_HALF"] as const;
export type HalfDayPeriod = (typeof HALF_DAY_PERIODS)[number];

export const HOLIDAY_SCOPES = ["ORGANIZATION", "DEPARTMENT", "LOCATION"] as const;

export function leaveStatusLabel(status: string) {
  return LEAVE_STATUS_LABELS[status as LeaveStatus] ?? status;
}

export function currentLeaveYear(workDate: string) {
  return Number(workDate.slice(0, 4));
}
