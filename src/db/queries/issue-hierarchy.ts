import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { issues, user, workflowStatuses } from "@/db/schema";
import {
  buildChildrenByParent,
  collectAncestorIds,
  collectDescendantIds,
  listEligibleParentIds,
} from "@/lib/issue-hierarchy";
import {
  calculateIssueProgress,
  calculateProjectProgress,
  type IssueProgress,
} from "@/lib/issue-progress";
import type { HierarchyIssueRow, IssueTreeNode } from "@/lib/issue-tree";

export type { HierarchyIssueRow, IssueTreeNode };

const hierarchySelect = {
  id: issues.id,
  projectId: issues.projectId,
  parentId: issues.parentId,
  issueKey: issues.issueKey,
  title: issues.title,
  type: issues.type,
  statusId: issues.statusId,
  statusName: workflowStatuses.name,
  statusCategory: workflowStatuses.category,
  assigneeId: issues.assigneeId,
  assigneeName: user.name,
  reporterId: issues.reporterId,
  sprintId: issues.sprintId,
};

export async function listProjectHierarchyIssues(projectId: string) {
  return db
    .select(hierarchySelect)
    .from(issues)
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .leftJoin(user, eq(issues.assigneeId, user.id))
    .where(eq(issues.projectId, projectId))
    .orderBy(asc(issues.issueKey));
}

export async function getProjectHierarchySnapshot(projectId: string) {
  const rows = await listProjectHierarchyIssues(projectId);
  const childrenByParent = buildChildrenByParent(rows);
  const progressById = calculateProjectProgress(rows, childrenByParent);
  return { rows, childrenByParent, progressById };
}

export function buildIssueTree(
  rootId: string,
  rows: readonly HierarchyIssueRow[],
  childrenByParent: ReadonlyMap<string, readonly string[]>,
  progressById: ReadonlyMap<string, IssueProgress>,
): IssueTreeNode[] {
  const byId = new Map(rows.map((row) => [row.id, row]));

  function toNode(id: string, seen: Set<string>): IssueTreeNode | null {
    const row = byId.get(id);
    if (!row || seen.has(id)) {
      return null;
    }
    const nextSeen = new Set(seen);
    nextSeen.add(id);
    const childIds = childrenByParent.get(id) ?? [];
    const children = childIds
      .map((childId) => toNode(childId, nextSeen))
      .filter((child): child is IssueTreeNode => child !== null);
    return {
      ...row,
      childCount: childIds.length,
      progress: progressById.get(id) ?? calculateIssueProgress(id, rows, childrenByParent),
      children,
    };
  }

  return (childrenByParent.get(rootId) ?? [])
    .map((childId) => toNode(childId, new Set([rootId])))
    .filter((child): child is IssueTreeNode => child !== null);
}

export async function getIssueAncestorTrail(issueId: string, projectId: string) {
  const rows = await listProjectHierarchyIssues(projectId);
  const parentById = new Map(rows.map((row) => [row.id, row.parentId]));
  const byId = new Map(rows.map((row) => [row.id, row]));
  return collectAncestorIds(issueId, parentById)
    .map((id) => byId.get(id))
    .filter((row): row is HierarchyIssueRow => Boolean(row))
    .reverse();
}

export async function listEligibleParentIssues(projectId: string, issueId: string | null) {
  const rows = await listProjectHierarchyIssues(projectId);
  const eligible = new Set(listEligibleParentIds(rows, issueId));
  return rows.filter((row) => eligible.has(row.id));
}

export async function listLinkableChildIssues(projectId: string, parentId: string) {
  const rows = await listProjectHierarchyIssues(projectId);
  const childrenByParent = buildChildrenByParent(rows);
  const blocked = new Set<string>([
    parentId,
    ...collectDescendantIds(parentId, childrenByParent),
    ...collectAncestorIds(parentId, new Map(rows.map((row) => [row.id, row.parentId]))),
  ]);
  return rows.filter((row) => !blocked.has(row.id) && row.parentId !== parentId);
}

export async function lockProjectIssues(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  projectId: string,
) {
  return tx
    .select({
      id: issues.id,
      parentId: issues.parentId,
      projectId: issues.projectId,
      sprintId: issues.sprintId,
      statusId: issues.statusId,
      assigneeId: issues.assigneeId,
      reporterId: issues.reporterId,
      issueKey: issues.issueKey,
      title: issues.title,
    })
    .from(issues)
    .where(eq(issues.projectId, projectId))
    .orderBy(issues.id)
    .for("update");
}

export async function syncDescendantSprints(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  descendantIds: string[],
  sprintId: string | null,
) {
  if (descendantIds.length === 0) {
    return;
  }
  await tx
    .update(issues)
    .set({ sprintId, updatedAt: new Date() })
    .where(inArray(issues.id, descendantIds));
}

export async function countDirectChildren(issueId: string) {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(issues)
    .where(eq(issues.parentId, issueId));
  return row?.count ?? 0;
}

export async function issueHasChildren(issueId: string) {
  const [row] = await db
    .select({ id: issues.id })
    .from(issues)
    .where(and(eq(issues.parentId, issueId)))
    .limit(1);
  return Boolean(row);
}
