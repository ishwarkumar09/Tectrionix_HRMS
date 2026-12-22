import { collectDescendantIds, type HierarchyNode } from "@/lib/issue-hierarchy";

export type ProgressIssue = HierarchyNode & {
  statusCategory: string;
};

export type IssueProgress = {
  totalDescendants: number;
  completedDescendants: number;
  incompleteDescendants: number;
  percent: number;
};

export function isCompletedCategory(statusCategory: string) {
  return statusCategory === "DONE";
}

export function emptyIssueProgress(): IssueProgress {
  return {
    totalDescendants: 0,
    completedDescendants: 0,
    incompleteDescendants: 0,
    percent: 0,
  };
}

export function calculateIssueProgress(
  issueId: string,
  issues: readonly ProgressIssue[],
  childrenByParent: ReadonlyMap<string, readonly string[]>,
): IssueProgress {
  const byId = new Map(issues.map((issue) => [issue.id, issue]));
  const descendantIds = collectDescendantIds(issueId, childrenByParent);
  if (descendantIds.length === 0) {
    return emptyIssueProgress();
  }

  let completedDescendants = 0;
  for (const descendantId of descendantIds) {
    const descendant = byId.get(descendantId);
    if (descendant && isCompletedCategory(descendant.statusCategory)) {
      completedDescendants += 1;
    }
  }

  const totalDescendants = descendantIds.length;
  const incompleteDescendants = totalDescendants - completedDescendants;
  return {
    totalDescendants,
    completedDescendants,
    incompleteDescendants,
    percent: Math.round((completedDescendants / totalDescendants) * 1000) / 10,
  };
}

export function calculateProjectProgress(
  issues: readonly ProgressIssue[],
  childrenByParent: ReadonlyMap<string, readonly string[]>,
) {
  const progressById = new Map<string, IssueProgress>();
  for (const issue of issues) {
    progressById.set(
      issue.id,
      calculateIssueProgress(issue.id, issues, childrenByParent),
    );
  }
  return progressById;
}

export function formatIssueProgress(progress: IssueProgress) {
  if (progress.totalDescendants === 0) {
    return null;
  }
  return `${progress.completedDescendants}/${progress.totalDescendants} completed · ${progress.percent}%`;
}

export function parentCompletionRequiresAcknowledgement(input: {
  nextCategory: string;
  currentCategory: string;
  incompleteDescendants: number;
  acknowledged: boolean;
}) {
  if (input.nextCategory !== "DONE" || input.currentCategory === "DONE") {
    return false;
  }
  if (input.incompleteDescendants <= 0) {
    return false;
  }
  return !input.acknowledged;
}
