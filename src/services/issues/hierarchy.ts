import { eq } from "drizzle-orm";
import { db } from "@/db";
import { issues } from "@/db/schema";
import {
  lockProjectIssues,
  syncDescendantSprints,
} from "@/db/queries/issue-hierarchy";
import {
  buildChildrenByParent,
  collectDescendantIds,
  wouldCreateIssueCycle,
} from "@/lib/issue-hierarchy";
import {
  calculateIssueProgress,
  parentCompletionRequiresAcknowledgement,
} from "@/lib/issue-progress";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export class HierarchyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HierarchyError";
  }
}

export class IncompleteDescendantsError extends Error {
  incompleteDescendants: number;

  constructor(incompleteDescendants: number) {
    super(
      `${incompleteDescendants} descendant issue${incompleteDescendants === 1 ? "" : "s"} ${incompleteDescendants === 1 ? "is" : "are"} still incomplete.`,
    );
    this.name = "IncompleteDescendantsError";
    this.incompleteDescendants = incompleteDescendants;
  }
}

export async function withProjectIssueLock<T>(
  projectId: string,
  work: (tx: Tx, locked: Awaited<ReturnType<typeof lockProjectIssues>>) => Promise<T>,
) {
  return db.transaction(async (tx) => {
    const locked = await lockProjectIssues(tx, projectId);
    return work(tx, locked);
  });
}

export function assertValidParentLink(input: {
  issueId: string | null;
  parentId: string | null | undefined;
  projectId: string;
  locked: Array<{ id: string; parentId: string | null; projectId: string }>;
}) {
  if (!input.parentId) {
    return null;
  }
  const parent = input.locked.find((row) => row.id === input.parentId);
  if (!parent) {
    throw new HierarchyError("Parent issue was not found.");
  }
  if (parent.projectId !== input.projectId) {
    throw new HierarchyError("Parent issue must belong to the same project.");
  }
  if (input.issueId && parent.id === input.issueId) {
    throw new HierarchyError("An issue cannot be its own parent.");
  }
  if (input.issueId) {
    const parentById = new Map(input.locked.map((row) => [row.id, row.parentId]));
    if (wouldCreateIssueCycle(input.issueId, parent.id, parentById)) {
      throw new HierarchyError("That parent would create a circular hierarchy.");
    }
  }
  return parent;
}

export async function applyParentAndSprint(input: {
  tx: Tx;
  issueId: string;
  parentId: string | null;
  sprintId: string | null;
  locked: Array<{ id: string; parentId: string | null }>;
}) {
  await input.tx
    .update(issues)
    .set({
      parentId: input.parentId,
      sprintId: input.sprintId,
      updatedAt: new Date(),
    })
    .where(eq(issues.id, input.issueId));

  const childrenByParent = buildChildrenByParent(
    input.locked.map((row) =>
      row.id === input.issueId ? { ...row, parentId: input.parentId } : row,
    ),
  );
  const descendantIds = collectDescendantIds(input.issueId, childrenByParent);
  await syncDescendantSprints(input.tx, descendantIds, input.sprintId);
  return descendantIds;
}

export async function syncIssueTreeSprint(input: {
  tx: Tx;
  issueId: string;
  sprintId: string | null;
  locked: Array<{ id: string; parentId: string | null }>;
}) {
  await input.tx
    .update(issues)
    .set({ sprintId: input.sprintId, updatedAt: new Date() })
    .where(eq(issues.id, input.issueId));
  const descendantIds = collectDescendantIds(
    input.issueId,
    buildChildrenByParent(input.locked),
  );
  await syncDescendantSprints(input.tx, descendantIds, input.sprintId);
  return descendantIds;
}

export function assertParentCompletionAllowed(input: {
  issueId: string;
  nextCategory: string;
  currentCategory: string;
  acknowledged: boolean;
  rows: Array<{ id: string; parentId: string | null; statusCategory: string }>;
}) {
  const childrenByParent = buildChildrenByParent(input.rows);
  const progress = calculateIssueProgress(input.issueId, input.rows, childrenByParent);
  if (
    parentCompletionRequiresAcknowledgement({
      nextCategory: input.nextCategory,
      currentCategory: input.currentCategory,
      incompleteDescendants: progress.incompleteDescendants,
      acknowledged: input.acknowledged,
    })
  ) {
    throw new IncompleteDescendantsError(progress.incompleteDescendants);
  }
  return progress;
}

export function inheritedSprintId(
  parent: { sprintId: string | null } | null,
  fallback: string | null,
) {
  return parent ? parent.sprintId : fallback;
}
