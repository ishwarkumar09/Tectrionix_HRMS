import { DASHBOARD_WIDGETS, type DashboardWidget } from "@/lib/project-constants";

export const DASHBOARD_WIDGET_LABELS: Record<DashboardWidget, string> = {
  project_summary: "Project summary",
  sprint_progress: "Sprint progress",
  workload: "Workload",
  overdue: "Overdue work",
  releases: "Releases",
  milestones: "Milestones",
  risks: "Risks",
  meetings: "Upcoming meetings",
  time_tracking: "Time tracking",
  activity: "Recent activity",
};

export const DASHBOARD_WIDGET_DEFINITIONS: Record<DashboardWidget, string> = {
  project_summary: "Counts of total, open, in-progress, done, blocked, and overdue issues.",
  sprint_progress: "Active sprint committed, completed, and remaining story points using the project aggregation.",
  workload: "Open issues and remaining story points grouped by assignee.",
  overdue: "Issues whose due date is before today and whose status is not Done.",
  releases: "Release status and unresolved linked work.",
  milestones: "Upcoming and overdue milestones.",
  risks: "Open risks scored from probability and impact.",
  meetings: "Meetings scheduled in the next 14 days.",
  time_tracking: "Completed logged minutes. Hours stay separate from story points.",
  activity: "Latest project activity events.",
};

export function parseDashboardWidgets(value: unknown): DashboardWidget[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is DashboardWidget =>
    DASHBOARD_WIDGETS.includes(item as DashboardWidget),
  );
}

export function countBy<T>(rows: T[], key: (row: T) => string) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const value = key(row) || "Unspecified";
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label));
}

export function isOverdueIssue(input: {
  dueDate: string | null | undefined;
  statusCategory: string;
  today: string;
}) {
  return Boolean(input.dueDate && input.dueDate < input.today && input.statusCategory !== "DONE");
}

export function cycleTimeDays(createdAt: Date, completedAt: Date) {
  const ms = completedAt.getTime() - createdAt.getTime();
  return Math.max(0, Math.round(ms / 86_400_000));
}

export function average(values: number[]) {
  if (values.length === 0) {
    return 0;
  }
  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
}
