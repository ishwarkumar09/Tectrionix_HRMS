import { eachDateInclusive, isWeekend } from "@/lib/capacity";

export const LEAVE_STATUSES = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export const DEFAULT_LEAVE_TYPES = [
  {
    name: "Casual Leave",
    code: "CL",
    description: "Short personal leave.",
    isPaid: true,
    annualAllowance: 12,
    halfDayAllowed: true,
  },
  {
    name: "Sick Leave",
    code: "SL",
    description: "Leave for illness or medical needs.",
    isPaid: true,
    annualAllowance: 8,
    halfDayAllowed: true,
  },
  {
    name: "Paid Leave",
    code: "PL",
    description: "Planned annual leave.",
    isPaid: true,
    annualAllowance: 15,
    halfDayAllowed: false,
  },
  {
    name: "Unpaid Leave",
    code: "UL",
    description: "Leave without pay.",
    isPaid: false,
    annualAllowance: 30,
    halfDayAllowed: true,
  },
] as const;

export function leaveStatusLabel(status: string) {
  if (status === "PENDING") return "Pending";
  if (status === "APPROVED") return "Approved";
  if (status === "REJECTED") return "Rejected";
  if (status === "CANCELLED") return "Cancelled";
  return status;
}

export function datesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
) {
  return startA <= endB && startB <= endA;
}

export function leaveDuration(input: {
  startDate: string;
  endDate: string;
  isHalfDay?: boolean;
  holidays?: readonly string[];
}) {
  if (input.endDate < input.startDate) {
    return 0;
  }
  const holidays = new Set(input.holidays ?? []);
  const workingDays = eachDateInclusive(input.startDate, input.endDate).filter(
    (date) => !isWeekend(date) && !holidays.has(date),
  );
  if (input.isHalfDay) {
    return workingDays.length === 1 && input.startDate === input.endDate ? 0.5 : 0;
  }
  return workingDays.length;
}

export function availableLeaveBalance(input: {
  openingBalance: number;
  accrued: number;
  adjusted: number;
  used: number;
}) {
  return (
    Math.round(
      (input.openingBalance + input.accrued + input.adjusted - input.used) * 100,
    ) / 100
  );
}

export function formatLeaveDays(value: number) {
  return `${value} ${value === 1 ? "day" : "days"}`;
}
