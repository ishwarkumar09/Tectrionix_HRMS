import { and, asc, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  employees,
  issueLinks,
  issues,
  projectMembers,
  projects,
  savedViews,
  sprints,
  timeEntries,
  user,
  workflowStatuses,
} from "@/db/schema";
import { isProjectAdmin } from "@/lib/project-access";

type AccessUser = {
  id: string;
  roles: readonly string[];
  permissions: readonly string[];
};

const assigneeUser = alias(user, "assignee_user");
const reporterUser = alias(user, "reporter_user");
const parentIssue = alias(issues, "parent_issue");

export type WorkViewIssue = {
  id: string;
  projectId: string;
  issueKey: string;
  title: string;
  type: string;
  priority: string;
  statusId: string;
  statusName: string;
  statusCategory: string;
  sprintId: string | null;
  sprintName: string | null;
  parentId: string | null;
  parentKey: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  reporterId: string;
  reporterName: string | null;
  storyPoints: number | null;
  estimateMinutes: number | null;
  remainingEstimateMinutes: number | null;
  startDate: string | null;
  dueDate: string | null;
  isBlocked: boolean;
  updatedAt: Date;
};

export async function listWorkViewIssues(projectId: string): Promise<WorkViewIssue[]> {
  return db
    .select({
      id: issues.id,
      projectId: issues.projectId,
      issueKey: issues.issueKey,
      title: issues.title,
      type: issues.type,
      priority: issues.priority,
      statusId: issues.statusId,
      statusName: workflowStatuses.name,
      statusCategory: workflowStatuses.category,
      sprintId: issues.sprintId,
      sprintName: sprints.name,
      parentId: issues.parentId,
      parentKey: parentIssue.issueKey,
      assigneeId: issues.assigneeId,
      assigneeName: assigneeUser.name,
      reporterId: issues.reporterId,
      reporterName: reporterUser.name,
      storyPoints: issues.storyPoints,
      estimateMinutes: issues.estimateMinutes,
      remainingEstimateMinutes: issues.remainingEstimateMinutes,
      startDate: issues.startDate,
      dueDate: issues.dueDate,
      isBlocked: issues.isBlocked,
      updatedAt: issues.updatedAt,
    })
    .from(issues)
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .leftJoin(sprints, eq(issues.sprintId, sprints.id))
    .leftJoin(assigneeUser, eq(issues.assigneeId, assigneeUser.id))
    .leftJoin(reporterUser, eq(issues.reporterId, reporterUser.id))
    .leftJoin(parentIssue, eq(issues.parentId, parentIssue.id))
    .where(eq(issues.projectId, projectId))
    .orderBy(asc(issues.rankOrder), asc(issues.issueKey));
}

export async function listProjectIssueLinks(projectId: string) {
  const sourceIssue = alias(issues, "link_source_issue");
  const targetIssue = alias(issues, "link_target_issue");
  return db
    .select({
      id: issueLinks.id,
      projectId: issueLinks.projectId,
      sourceIssueId: issueLinks.sourceIssueId,
      targetIssueId: issueLinks.targetIssueId,
      linkType: issueLinks.linkType,
      dependencyKind: issueLinks.dependencyKind,
      status: issueLinks.status,
      blockerReason: issueLinks.blockerReason,
    })
    .from(issueLinks)
    .innerJoin(sourceIssue, eq(issueLinks.sourceIssueId, sourceIssue.id))
    .innerJoin(targetIssue, eq(issueLinks.targetIssueId, targetIssue.id))
    .where(or(eq(sourceIssue.projectId, projectId), eq(targetIssue.projectId, projectId)));
}

export async function listAccessibleProjectLinks(projectIds: string[]) {
  if (projectIds.length === 0) {
    return [];
  }
  return db
    .select({
      id: issueLinks.id,
      projectId: issueLinks.projectId,
      sourceIssueId: issueLinks.sourceIssueId,
      targetIssueId: issueLinks.targetIssueId,
      linkType: issueLinks.linkType,
      dependencyKind: issueLinks.dependencyKind,
    })
    .from(issueLinks)
    .where(inArray(issueLinks.projectId, projectIds));
}

export async function listLoggedMinutesByIssue(projectId: string) {
  const rows = await db
    .select({
      issueId: timeEntries.issueId,
      minutes: sql<number>`coalesce(sum(${timeEntries.durationMinutes}), 0)`,
    })
    .from(timeEntries)
    .innerJoin(issues, eq(timeEntries.issueId, issues.id))
    .where(and(eq(issues.projectId, projectId), eq(timeEntries.status, "COMPLETED")))
    .groupBy(timeEntries.issueId);
  return new Map(rows.map((row) => [row.issueId, Number(row.minutes)]));
}

export async function listLoggedMinutesByAssignee(projectId: string) {
  const rows = await db
    .select({
      userId: employees.userId,
      minutes: sql<number>`coalesce(sum(${timeEntries.durationMinutes}), 0)`,
    })
    .from(timeEntries)
    .innerJoin(issues, eq(timeEntries.issueId, issues.id))
    .innerJoin(employees, eq(timeEntries.employeeId, employees.id))
    .where(and(eq(issues.projectId, projectId), eq(timeEntries.status, "COMPLETED")))
    .groupBy(employees.userId);
  return new Map(rows.map((row) => [row.userId, Number(row.minutes)]));
}

export async function listSavedViews(projectId: string, userId: string) {
  return db
    .select()
    .from(savedViews)
    .where(
      and(
        eq(savedViews.projectId, projectId),
        or(eq(savedViews.ownerId, userId), eq(savedViews.visibility, "SHARED")),
      ),
    )
    .orderBy(desc(savedViews.updatedAt));
}

export async function getSavedViewById(id: string) {
  const [row] = await db.select().from(savedViews).where(eq(savedViews.id, id)).limit(1);
  return row ?? null;
}

export async function listRoadmapProjects(user: AccessUser) {
  const memberships = await db
    .select({ projectId: projectMembers.projectId })
    .from(projectMembers)
    .where(eq(projectMembers.userId, user.id));
  const memberIds = memberships.map((row) => row.projectId);
  const conditions = [isNull(projects.archivedAt)];
  if (!isProjectAdmin(user)) {
    if (memberIds.length === 0) {
      return [];
    }
    conditions.push(inArray(projects.id, memberIds));
  }
  return db
    .select({
      id: projects.id,
      key: projects.key,
      name: projects.name,
      status: projects.status,
      startDate: projects.startDate,
      targetEndDate: projects.targetEndDate,
      deadline: projects.deadline,
    })
    .from(projects)
    .where(and(...conditions))
    .orderBy(asc(projects.name));
}

export async function listRoadmapEpics(projectIds: string[]) {
  if (projectIds.length === 0) {
    return [];
  }
  return db
    .select({
      id: issues.id,
      projectId: issues.projectId,
      issueKey: issues.issueKey,
      title: issues.title,
      type: issues.type,
      startDate: issues.startDate,
      dueDate: issues.dueDate,
      statusCategory: workflowStatuses.category,
      isBlocked: issues.isBlocked,
      assigneeName: user.name,
    })
    .from(issues)
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .leftJoin(user, eq(issues.assigneeId, user.id))
    .where(and(inArray(issues.projectId, projectIds), eq(issues.type, "EPIC")))
    .orderBy(asc(issues.issueKey));
}
