import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { boardWipLimits, issues, user, workflowStatuses } from "@/db/schema";
import type { BoardIssue } from "@/lib/board";

const boardIssueSelect = {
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
};

function mapBoardIssue(row: {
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
  updatedAt: Date;
  reporterId: string;
  parentId: string | null;
}): BoardIssue {
  return {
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
  };
}

export async function listBoardIssues(sprintId: string): Promise<BoardIssue[]> {
  const rows = await db
    .select(boardIssueSelect)
    .from(issues)
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .leftJoin(user, eq(issues.assigneeId, user.id))
    .where(eq(issues.sprintId, sprintId))
    .orderBy(asc(issues.rankOrder), asc(issues.issueKey));

  return rows.map(mapBoardIssue);
}

export async function listProjectBoardIssues(projectId: string): Promise<BoardIssue[]> {
  const rows = await db
    .select(boardIssueSelect)
    .from(issues)
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .leftJoin(user, eq(issues.assigneeId, user.id))
    .where(eq(issues.projectId, projectId))
    .orderBy(asc(issues.rankOrder), asc(issues.issueKey));
  return rows.map(mapBoardIssue);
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

export async function listProjectColumnIssues(projectId: string, statusId: string) {
  return db
    .select({
      id: issues.id,
      rankOrder: issues.rankOrder,
      issueKey: issues.issueKey,
    })
    .from(issues)
    .where(and(eq(issues.projectId, projectId), eq(issues.statusId, statusId)))
    .orderBy(asc(issues.rankOrder), asc(issues.issueKey));
}

export async function listBoardWipLimits(projectId: string) {
  return db
    .select({
      statusId: boardWipLimits.statusId,
      wipLimit: boardWipLimits.wipLimit,
    })
    .from(boardWipLimits)
    .where(eq(boardWipLimits.projectId, projectId));
}
