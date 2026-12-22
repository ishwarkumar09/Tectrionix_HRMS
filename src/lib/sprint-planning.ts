import type { SprintStatus, WorkflowCategory } from "@/lib/project-constants";

export type SprintIssuePoints = {
  storyPoints: number | null;
  statusCategory: string;
};

export function sumStoryPoints(issues: Array<{ storyPoints: number | null }>) {
  return issues.reduce((total, issue) => total + (issue.storyPoints ?? 0), 0);
}

export function isCapacityExceeded(usedPoints: number, capacityPoints: number) {
  return usedPoints > capacityPoints;
}

export function isIssueCompleted(statusCategory: string) {
  return statusCategory === "DONE";
}

export function splitSprintIssues<T extends SprintIssuePoints>(issues: T[]) {
  const completed: T[] = [];
  const unfinished: T[] = [];
  for (const issue of issues) {
    if (isIssueCompleted(issue.statusCategory)) {
      completed.push(issue);
    } else {
      unfinished.push(issue);
    }
  }
  return { completed, unfinished };
}

export function canStartSprint(status: SprintStatus | string, hasActiveSprint: boolean) {
  return status === "PLANNED" && !hasActiveSprint;
}

export function canCancelSprint(status: SprintStatus | string) {
  return status === "PLANNED";
}

export function canCompleteSprint(status: SprintStatus | string) {
  return status === "ACTIVE";
}

export function canEditSprint(status: SprintStatus | string) {
  return status === "PLANNED" || status === "ACTIVE";
}

export function canAssignIssueToSprint(status: SprintStatus | string | null) {
  return status === null || status === "PLANNED" || status === "ACTIVE";
}

export function canUseKanbanBoard(methodology: string | null | undefined) {
  return methodology === "KANBAN" || methodology === "HYBRID" || methodology === "WATERFALL";
}

export function resolveUnfinishedDestination(
  destination: "backlog" | "next" | "sprint",
  nextPlannedSprintId: string | null,
  selectedSprintId?: string | null,
) {
  if (destination === "next") {
    if (!nextPlannedSprintId) {
      throw new Error("There is no planned sprint to receive unfinished issues.");
    }
    return nextPlannedSprintId;
  }
  if (destination === "sprint") {
    if (!selectedSprintId) {
      throw new Error("Choose a destination sprint for unfinished issues.");
    }
    return selectedSprintId;
  }
  return null;
}

export function isWorkflowCategory(value: string): value is WorkflowCategory {
  return value === "TODO" || value === "IN_PROGRESS" || value === "DONE";
}
