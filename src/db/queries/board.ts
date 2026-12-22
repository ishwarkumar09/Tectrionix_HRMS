import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { issues, user, workflowStatuses } from "@/db/schema";
import type { BoardIssue } from "@/lib/board";

export async function listBoardIssues(sprintId: string): Promise<BoardIssue[]> {
  const rows = await db
    .select({
      id: issues.id,
      issueKey: issues.issueKey,
      title: issues.title,
      type: issues.type,
      priority: issues.priority,
      statusId: issues.statusId,
      statusName: workflowStatuses.name,
      statusCategory: workflowStatuses.category,
      assigneeId: issues.assigneeId,
      assigneeName: user.name,
      storyPoints: issues.storyPoints,
      isBlocked: issues.isBlocked,
      dueDate: issues.dueDate,
      rankOrder: issues.rankOrder,
      updatedAt: issues.updatedAt,
      reporterId: issues.reporterId,
      parentId: issues.parentId,
    })
    .from(issues)
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .leftJoin(user, eq(issues.assigneeId, user.id))
    .where(eq(issues.sprintId, sprintId))
    .orderBy(asc(issues.rankOrder), asc(issues.issueKey));

  return rows.map((row) => ({
    id: row.id,
    issueKey: row.issueKey,
    title: row.title,
    type: row.type,
    priority: row.priority,
    statusId: row.statusId,
    statusName: row.statusName,
    statusCategory: row.statusCategory,
    assigneeId: row.assigneeId,
    assigneeName: row.assigneeName,
    storyPoints: row.storyPoints,
    isBlocked: row.isBlocked,
    dueDate: row.dueDate,
      rankOrder: row.rankOrder,
      updatedAt: row.updatedAt.toISOString(),
      reporterId: row.reporterId,
      parentId: row.parentId,
      childCount: 0,
      completedDescendants: 0,
      totalDescendants: 0,
      progressPercent: 0,
    }));
}

export async function listColumnIssues(sprintId: string, statusId: string) {
  return db
    .select({
      id: issues.id,
      rankOrder: issues.rankOrder,
      issueKey: issues.issueKey,
    })
    .from(issues)
    .where(and(eq(issues.sprintId, sprintId), eq(issues.statusId, statusId)))
    .orderBy(asc(issues.rankOrder), asc(issues.issueKey));
}
