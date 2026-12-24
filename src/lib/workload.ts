import { isWeekend } from "@/lib/capacity";

export const DEFAULT_DAILY_HOURS = 8;
export const DEFAULT_TASK_MINUTES = 60;

export type WorkloadIssue = {
  id: string;
  issueKey: string;
  title: string;
  projectId: string;
  projectName: string;
  type: string;
  priority: string;
  statusName: string;
  statusCategory: string;
  sprintId: string | null;
  sprintName: string | null;
  sprintStatus: string | null;
  startDate: string | null;
  dueDate: string | null;
  remainingEstimateMinutes: number | null;
  estimateMinutes: number | null;
  storyPoints: number | null;
  isBlocked: boolean;
};

export type WorkloadSummary = {
  dailyTasks: WorkloadIssue[];
  backlog: WorkloadIssue[];
  openIssues: WorkloadIssue[];
  capacityHours: number;
  allocatedHours: number;
  freeHours: number;
  overbookedHours: number;
};

export function isOpenIssue(issue: Pick<WorkloadIssue, "statusCategory">) {
  return issue.statusCategory !== "DONE";
}

export function isDailyTask(
  issue: Pick<WorkloadIssue, "statusCategory" | "sprintStatus" | "dueDate">,
  today: string,
) {
  if (!isOpenIssue(issue)) {
    return false;
  }
  if (issue.statusCategory === "IN_PROGRESS") {
    return true;
  }
  if (issue.sprintStatus === "ACTIVE") {
    return true;
  }
  return Boolean(issue.dueDate && issue.dueDate <= today);
}

export function isBacklogTask(
  issue: Pick<WorkloadIssue, "statusCategory" | "sprintId">,
) {
  return isOpenIssue(issue) && issue.sprintId === null;
}

export function issueAllocatedMinutes(
  issue: Pick<
    WorkloadIssue,
    "remainingEstimateMinutes" | "estimateMinutes" | "storyPoints"
  >,
) {
  if (issue.remainingEstimateMinutes != null) {
    return Math.max(0, issue.remainingEstimateMinutes);
  }
  if (issue.estimateMinutes != null) {
    return Math.max(0, issue.estimateMinutes);
  }
  if (issue.storyPoints != null) {
    return Math.max(0, issue.storyPoints) * 60;
  }
  return DEFAULT_TASK_MINUTES;
}

export function dailyCapacityHours(input: {
  today: string;
  employmentType?: string | null;
  employmentStatus?: string | null;
  dailyHours?: number;
}) {
  if (input.employmentStatus === "ON_LEAVE" || isWeekend(input.today)) {
    return 0;
  }
  const dailyHours = input.dailyHours ?? DEFAULT_DAILY_HOURS;
  return input.employmentType === "PART_TIME" ? dailyHours / 2 : dailyHours;
}

export function roundHours(value: number) {
  return Math.round(value * 10) / 10;
}

export function formatHours(value: number) {
  return `${roundHours(value)}h`;
}

export function summarizeWorkload(
  issues: readonly WorkloadIssue[],
  input: {
    today: string;
    employmentType?: string | null;
    employmentStatus?: string | null;
    dailyHours?: number;
  },
): WorkloadSummary {
  const openIssues = issues.filter(isOpenIssue);
  const dailyTasks = openIssues.filter((issue) => isDailyTask(issue, input.today));
  const dailyIds = new Set(dailyTasks.map((issue) => issue.id));
  const backlog = openIssues.filter(
    (issue) => isBacklogTask(issue) && !dailyIds.has(issue.id),
  );
  const capacityHours = dailyCapacityHours(input);
  const allocatedHours = roundHours(
    dailyTasks.reduce((total, issue) => total + issueAllocatedMinutes(issue), 0) / 60,
  );
  const freeHours = roundHours(Math.max(0, capacityHours - allocatedHours));
  const overbookedHours = roundHours(Math.max(0, allocatedHours - capacityHours));

  return {
    dailyTasks,
    backlog,
    openIssues,
    capacityHours,
    allocatedHours,
    freeHours,
    overbookedHours,
  };
}
