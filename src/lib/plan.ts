import { eachDateInclusive, isWeekend } from "@/lib/capacity";
import {
  dailyCapacityHours,
  formatHours,
  isOpenIssue,
  issueAllocatedMinutes,
  roundHours,
  type WorkloadIssue,
} from "@/lib/workload";

export type PlanView = "week" | "month";

export type PlanDay = {
  date: string;
  inPeriod: boolean;
  weekend: boolean;
  issues: WorkloadIssue[];
  allocatedHours: number;
  capacityHours: number;
  freeHours: number;
};

export type MemberPlan = {
  days: PlanDay[];
  overdue: WorkloadIssue[];
  unscheduled: WorkloadIssue[];
  plannedCount: number;
  capacityHours: number;
  allocatedHours: number;
  freeHours: number;
};

function parseUtc(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatUtc(value: Date) {
  return value.toISOString().slice(0, 10);
}

export function addDays(value: string, amount: number) {
  const date = parseUtc(value);
  date.setUTCDate(date.getUTCDate() + amount);
  return formatUtc(date);
}

export function startOfWeek(value: string, weekStartsOn: number) {
  const date = parseUtc(value);
  const day = date.getUTCDay();
  const delta = (day - weekStartsOn + 7) % 7;
  date.setUTCDate(date.getUTCDate() - delta);
  return formatUtc(date);
}

export function endOfWeek(value: string, weekStartsOn: number) {
  return addDays(startOfWeek(value, weekStartsOn), 6);
}

export function startOfMonth(value: string) {
  return `${value.slice(0, 7)}-01`;
}

export function endOfMonth(value: string) {
  const date = parseUtc(startOfMonth(value));
  date.setUTCMonth(date.getUTCMonth() + 1);
  date.setUTCDate(0);
  return formatUtc(date);
}

export function shiftPlanAnchor(value: string, view: PlanView, direction: -1 | 1) {
  if (view === "week") {
    return addDays(value, direction * 7);
  }
  const date = parseUtc(startOfMonth(value));
  date.setUTCMonth(date.getUTCMonth() + direction);
  return formatUtc(date);
}

export function planPeriod(input: {
  anchor: string;
  view: PlanView;
  weekStartsOn: number;
}) {
  if (input.view === "week") {
    const start = startOfWeek(input.anchor, input.weekStartsOn);
    const end = addDays(start, 6);
    return { start, end, dates: eachDateInclusive(start, end) };
  }

  const monthStart = startOfMonth(input.anchor);
  const monthEnd = endOfMonth(input.anchor);
  const start = startOfWeek(monthStart, input.weekStartsOn);
  const end = endOfWeek(monthEnd, input.weekStartsOn);
  return {
    start: monthStart,
    end: monthEnd,
    dates: eachDateInclusive(start, end),
  };
}

export function issuePlanDates(issue: Pick<WorkloadIssue, "startDate" | "dueDate">) {
  if (issue.startDate && issue.dueDate) {
    const start = issue.startDate <= issue.dueDate ? issue.startDate : issue.dueDate;
    const end = issue.startDate <= issue.dueDate ? issue.dueDate : issue.startDate;
    return eachDateInclusive(start, end);
  }
  if (issue.dueDate) {
    return [issue.dueDate];
  }
  if (issue.startDate) {
    return [issue.startDate];
  }
  return [];
}

export function issueOccursOn(
  issue: Pick<WorkloadIssue, "startDate" | "dueDate" | "statusCategory">,
  date: string,
) {
  if (!isOpenIssue(issue)) {
    return false;
  }
  return issuePlanDates(issue).includes(date);
}

export function issueInPlanPeriod(
  issue: Pick<WorkloadIssue, "startDate" | "dueDate" | "statusCategory">,
  periodStart: string,
  periodEnd: string,
) {
  if (!isOpenIssue(issue)) {
    return false;
  }
  const dates = issuePlanDates(issue);
  if (dates.some((date) => date >= periodStart && date <= periodEnd)) {
    return true;
  }
  return Boolean(issue.dueDate && issue.dueDate < periodStart);
}

export function weekdayLabel(date: string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    timeZone: "UTC",
  }).format(parseUtc(date));
}

export function buildMemberPlan(
  issues: readonly WorkloadIssue[],
  input: {
    dates: string[];
    periodStart: string;
    periodEnd: string;
    employmentType?: string | null;
    employmentStatus?: string | null;
  },
): MemberPlan {
  const openIssues = issues.filter(isOpenIssue);
  const overdue = openIssues.filter(
    (issue) => issue.dueDate !== null && issue.dueDate < input.periodStart,
  );
  const unscheduled = openIssues.filter(
    (issue) => issuePlanDates(issue).length === 0,
  );
  const days = input.dates.map((date) => {
    const dayIssues = openIssues.filter((issue) => issueOccursOn(issue, date));
    const capacityHours = dailyCapacityHours({
      today: date,
      employmentType: input.employmentType,
      employmentStatus: input.employmentStatus,
    });
    const allocatedHours = roundHours(
      dayIssues.reduce((total, issue) => total + issueAllocatedMinutes(issue), 0) / 60,
    );
    return {
      date,
      inPeriod: date >= input.periodStart && date <= input.periodEnd,
      weekend: isWeekend(date),
      issues: dayIssues,
      allocatedHours,
      capacityHours,
      freeHours: roundHours(Math.max(0, capacityHours - allocatedHours)),
    };
  });
  const periodDays = days.filter((day) => day.inPeriod);
  const capacityHours = roundHours(
    periodDays.reduce((total, day) => total + day.capacityHours, 0),
  );
  const allocatedHours = roundHours(
    periodDays.reduce((total, day) => total + day.allocatedHours, 0),
  );

  return {
    days,
    overdue,
    unscheduled,
    plannedCount: new Set(periodDays.flatMap((day) => day.issues.map((issue) => issue.id))).size,
    capacityHours,
    allocatedHours,
    freeHours: roundHours(Math.max(0, capacityHours - allocatedHours)),
  };
}

export function planPeriodLabel(input: {
  view: PlanView;
  start: string;
  end: string;
  formatDate: (value: string) => string;
}) {
  if (input.view === "week") {
    return `${input.formatDate(input.start)} – ${input.formatDate(input.end)}`;
  }
  const month = new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(parseUtc(input.start));
  return month;
}

export { formatHours };
