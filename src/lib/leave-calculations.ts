import { getLocalWeekday } from "@/lib/attendance-dates";

export function eachDate(startDate: string, endDate: string) {
  const dates: string[] = [];
  const cursor = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

export function leaveRangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
) {
  return startA <= endB && startB <= endA;
}

export function calculateLeaveDuration(input: {
  startDate: string;
  endDate: string;
  isHalfDay: boolean;
  weekOffDays: number[];
  holidayDates: string[];
  timezone: string;
}) {
  if (input.endDate < input.startDate) {
    return 0;
  }

  const holidays = new Set(input.holidayDates);
  const workingDays = eachDate(input.startDate, input.endDate).filter((date) => {
    if (holidays.has(date)) {
      return false;
    }
    return !input.weekOffDays.includes(getLocalWeekday(date, input.timezone));
  });

  if (input.isHalfDay) {
    return workingDays.length === 1 && input.startDate === input.endDate ? 0.5 : 0;
  }

  return workingDays.length;
}

export function computeAvailableBalance(input: {
  openingBalance: number;
  accrued: number;
  used: number;
  adjusted: number;
}) {
  return (
    Number(input.openingBalance) +
    Number(input.accrued) +
    Number(input.adjusted) -
    Number(input.used)
  );
}

export function accruedForPolicy(input: {
  accrualType: string;
  annualAllowance: number;
  periodYear: number;
  asOfDate: string;
}) {
  if (input.accrualType === "NONE") {
    return 0;
  }
  if (input.accrualType === "MONTHLY") {
    const year = Number(input.asOfDate.slice(0, 4));
    if (year < input.periodYear) {
      return 0;
    }
    const month =
      year > input.periodYear ? 12 : Number(input.asOfDate.slice(5, 7));
    return Number(((input.annualAllowance / 12) * month).toFixed(2));
  }
  return Number(input.annualAllowance);
}

export function canDeductBalance(input: {
  available: number;
  duration: number;
  allowNegativeBalance: boolean;
}) {
  return input.allowNegativeBalance || input.available >= input.duration;
}
