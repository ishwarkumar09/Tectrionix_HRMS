import type { CapacityAggregation } from "@/lib/project-constants";
import { CAPACITY_AGGREGATION_LABELS } from "@/lib/project-constants";

export type CapacityIssue = {
  id: string;
  parentId?: string | null;
  storyPoints: number | null;
  statusCategory?: string;
};

export function capacityAggregationLabel(strategy: CapacityAggregation | string) {
  if (strategy === "ALL_ISSUES" || strategy === "LEAF_ONLY" || strategy === "PARENT_ONLY") {
    return CAPACITY_AGGREGATION_LABELS[strategy];
  }
  return CAPACITY_AGGREGATION_LABELS.ALL_ISSUES;
}

export function issuesForCapacityAggregation<T extends CapacityIssue>(
  issues: T[],
  strategy: CapacityAggregation | string = "ALL_ISSUES",
) {
  if (strategy === "LEAF_ONLY") {
    const parentIds = new Set(
      issues.map((issue) => issue.parentId).filter((id): id is string => Boolean(id)),
    );
    return issues.filter((issue) => !parentIds.has(issue.id));
  }
  if (strategy === "PARENT_ONLY") {
    const parentIds = new Set(
      issues.map((issue) => issue.parentId).filter((id): id is string => Boolean(id)),
    );
    return issues.filter((issue) => parentIds.has(issue.id) || !issue.parentId);
  }
  return issues;
}

export function aggregateStoryPoints(
  issues: CapacityIssue[],
  strategy: CapacityAggregation | string = "ALL_ISSUES",
) {
  return issuesForCapacityAggregation(issues, strategy).reduce(
    (total, issue) => total + (issue.storyPoints ?? 0),
    0,
  );
}

export function remainingStoryPoints(
  issues: CapacityIssue[],
  strategy: CapacityAggregation | string = "ALL_ISSUES",
) {
  return issuesForCapacityAggregation(issues, strategy)
    .filter((issue) => issue.statusCategory !== "DONE")
    .reduce((total, issue) => total + (issue.storyPoints ?? 0), 0);
}

function parseDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatDate(value: Date) {
  return value.toISOString().slice(0, 10);
}

export function eachDateInclusive(startDate: string, endDate: string) {
  const dates: string[] = [];
  const cursor = parseDate(startDate);
  const end = parseDate(endDate);
  while (cursor.getTime() <= end.getTime()) {
    dates.push(formatDate(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

export function isWeekend(date: string) {
  const day = parseDate(date).getUTCDay();
  return day === 0 || day === 6;
}

export function workingDates(input: {
  startDate: string;
  endDate: string;
  holidays?: string[];
}) {
  const holidays = new Set(input.holidays ?? []);
  return eachDateInclusive(input.startDate, input.endDate).filter(
    (date) => !isWeekend(date) && !holidays.has(date),
  );
}

export function countLeaveDays(input: {
  workingDates: string[];
  leaveRanges: Array<{ startDate: string; endDate: string; isHalfDay?: boolean }>;
}) {
  let days = 0;
  for (const date of input.workingDates) {
    for (const leave of input.leaveRanges) {
      if (date >= leave.startDate && date <= leave.endDate) {
        days += leave.isHalfDay ? 0.5 : 1;
        break;
      }
    }
  }
  return days;
}

export function memberCapacityHours(input: {
  workingDayCount: number;
  leaveDays: number;
  dailyHours: number;
  employmentType?: string | null;
}) {
  const availableDays = Math.max(0, input.workingDayCount - input.leaveDays);
  const dailyHours =
    input.employmentType === "PART_TIME" ? input.dailyHours / 2 : input.dailyHours;
  return Math.round(availableDays * dailyHours * 10) / 10;
}

export function sprintDatesAreComplete(startDate: string | null, endDate: string | null) {
  return Boolean(startDate && endDate && startDate <= endDate);
}
