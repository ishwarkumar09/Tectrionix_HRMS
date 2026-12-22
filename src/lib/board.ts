import { sortByRank } from "@/lib/rank";

export type BoardIssue = {
  id: string;
  issueKey: string;
  title: string;
  type: string;
  priority: string;
  statusId: string;
  statusName: string;
  statusCategory: string;
  assigneeId: string | null;
  assigneeName: string | null;
  storyPoints: number | null;
  isBlocked: boolean;
  dueDate: string | null;
  rankOrder: string;
  updatedAt: string;
  reporterId: string;
  parentId: string | null;
  childCount: number;
  completedDescendants: number;
  totalDescendants: number;
  progressPercent: number;
};

export type BoardStatus = {
  id: string;
  name: string;
  category: string;
  orderIndex: number;
  color: string | null;
};

export type BoardFilters = {
  q?: string;
  assigneeId?: string;
  priority?: string;
  type?: string;
  blocked?: "true" | "false";
};

export function issueMatchesBoardFilters(issue: BoardIssue, filters: BoardFilters) {
  const query = filters.q?.trim().toLowerCase() ?? "";
  if (query) {
    const haystack = `${issue.issueKey} ${issue.title}`.toLowerCase();
    if (!haystack.includes(query)) {
      return false;
    }
  }
  if (filters.assigneeId && issue.assigneeId !== filters.assigneeId) {
    return false;
  }
  if (filters.priority && issue.priority !== filters.priority) {
    return false;
  }
  if (filters.type && issue.type !== filters.type) {
    return false;
  }
  if (filters.blocked === "true" && !issue.isBlocked) {
    return false;
  }
  if (filters.blocked === "false" && issue.isBlocked) {
    return false;
  }
  return true;
}

export function groupIssuesByStatus(issues: BoardIssue[], statuses: BoardStatus[]) {
  const grouped = new Map<string, BoardIssue[]>();
  for (const status of statuses) {
    grouped.set(status.id, []);
  }
  for (const issue of sortByRank(issues)) {
    const column = grouped.get(issue.statusId);
    if (column) {
      column.push(issue);
    }
  }
  return grouped;
}

export function neighborsForDrop(
  columnIssues: BoardIssue[],
  movingIssueId: string,
  targetIssueId: string | null,
) {
  const remaining = sortByRank(columnIssues.filter((issue) => issue.id !== movingIssueId));
  if (!targetIssueId) {
    return {
      previousIssueId: remaining.at(-1)?.id ?? null,
      nextIssueId: null,
    };
  }

  const targetIndex = remaining.findIndex((issue) => issue.id === targetIssueId);
  if (targetIndex === -1) {
    return {
      previousIssueId: remaining.at(-1)?.id ?? null,
      nextIssueId: null,
    };
  }

  return {
    previousIssueId: remaining[targetIndex - 1]?.id ?? null,
    nextIssueId: remaining[targetIndex]?.id ?? null,
  };
}

export function applyOptimisticMove(
  issues: BoardIssue[],
  input: {
    issueId: string;
    statusId: string;
    statusName: string;
    statusCategory: string;
    previousIssueId: string | null;
    nextIssueId: string | null;
    rankOrder: string;
  },
) {
  return issues.map((issue) =>
    issue.id === input.issueId
      ? {
          ...issue,
          statusId: input.statusId,
          statusName: input.statusName,
          statusCategory: input.statusCategory,
          rankOrder: input.rankOrder,
        }
      : issue,
  );
}

export function isIssueOverdue(issue: Pick<BoardIssue, "dueDate" | "statusCategory">, today: string) {
  return Boolean(issue.dueDate && issue.dueDate < today && issue.statusCategory !== "DONE");
}

export function standupHighlight(issue: BoardIssue) {
  if (issue.isBlocked) {
    return "Blocked";
  }
  if (/review/i.test(issue.statusName)) {
    return "In Review";
  }
  if (issue.statusCategory === "DONE") {
    return "Done";
  }
  if (issue.statusCategory === "IN_PROGRESS") {
    return "In Progress";
  }
  return "To Do";
}

export function groupStandupIssues(issues: BoardIssue[], assigneeId?: string) {
  const filtered = assigneeId
    ? issues.filter((issue) => issue.assigneeId === assigneeId)
    : issues;
  const groups = new Map<string, { assigneeId: string | null; assigneeName: string; issues: BoardIssue[] }>();

  for (const issue of sortByRank(filtered)) {
    const key = issue.assigneeId ?? "unassigned";
    const existing = groups.get(key);
    if (existing) {
      existing.issues.push(issue);
      continue;
    }
    groups.set(key, {
      assigneeId: issue.assigneeId,
      assigneeName: issue.assigneeName ?? "Unassigned",
      issues: [issue],
    });
  }

  return [...groups.values()].sort((left, right) => {
    if (left.assigneeId === null) {
      return 1;
    }
    if (right.assigneeId === null) {
      return -1;
    }
    return left.assigneeName.localeCompare(right.assigneeName);
  });
}

export function recentlyUpdatedIssues(issues: BoardIssue[], limit = 8) {
  return [...issues]
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
    .slice(0, limit);
}

export function overdueIssues(issues: BoardIssue[], today: string) {
  return sortByRank(issues.filter((issue) => isIssueOverdue(issue, today)));
}
