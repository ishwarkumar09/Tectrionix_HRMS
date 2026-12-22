import { and, asc, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activityLogs,
  employees,
  issueComments,
  issues,
  projectMembers,
  projects,
  user,
  workflowStatuses,
} from "@/db/schema";
import type { ProjectRole } from "@/lib/project-constants";

export async function listProjectsForUser(userId: string, includeAll: boolean) {
  if (includeAll) {
    return db
      .select({
        id: projects.id,
        name: projects.name,
        key: projects.key,
        description: projects.description,
        leadId: projects.leadId,
        archivedAt: projects.archivedAt,
        leadName: user.name,
      })
      .from(projects)
      .leftJoin(user, eq(projects.leadId, user.id))
      .where(isNull(projects.archivedAt))
      .orderBy(asc(projects.name));
  }

  return db
    .select({
      id: projects.id,
      name: projects.name,
      key: projects.key,
      description: projects.description,
      leadId: projects.leadId,
      archivedAt: projects.archivedAt,
      leadName: user.name,
    })
    .from(projects)
    .innerJoin(projectMembers, eq(projectMembers.projectId, projects.id))
    .leftJoin(user, eq(projects.leadId, user.id))
    .where(and(eq(projectMembers.userId, userId), isNull(projects.archivedAt)))
    .orderBy(asc(projects.name));
}

export async function getProjectById(id: string) {
  const [row] = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  return row ?? null;
}

export async function getProjectMembership(projectId: string, userId: string) {
  const [row] = await db
    .select()
    .from(projectMembers)
    .where(
      and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)),
    )
    .limit(1);
  return row ? { ...row, role: row.role as ProjectRole } : null;
}

export async function listProjectMembers(projectId: string) {
  return db
    .select({
      projectId: projectMembers.projectId,
      userId: projectMembers.userId,
      role: projectMembers.role,
      name: user.name,
      email: user.email,
      employeeCode: employees.employeeCode,
    })
    .from(projectMembers)
    .innerJoin(user, eq(projectMembers.userId, user.id))
    .leftJoin(employees, eq(employees.userId, user.id))
    .where(eq(projectMembers.projectId, projectId))
    .orderBy(asc(user.name));
}

export async function listWorkflowStatuses(projectId: string) {
  return db
    .select()
    .from(workflowStatuses)
    .where(eq(workflowStatuses.projectId, projectId))
    .orderBy(asc(workflowStatuses.orderIndex), asc(workflowStatuses.name));
}

export async function getWorkflowStatusById(id: string) {
  const [row] = await db
    .select()
    .from(workflowStatuses)
    .where(eq(workflowStatuses.id, id))
    .limit(1);
  return row ?? null;
}

export async function listAssignableUsers() {
  return db
    .select({
      userId: employees.userId,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
    })
    .from(employees)
    .where(inArray(employees.employmentStatus, ["ACTIVE", "ON_LEAVE"]))
    .orderBy(asc(employees.firstName), asc(employees.lastName));
}

export async function listProjectIssues(
  projectId: string,
  filters: {
    q?: string;
    assigneeId?: string;
    priority?: string;
    type?: string;
    statusId?: string;
    blocked?: "true" | "false";
    dueDate?: string;
  },
) {
  const conditions = [eq(issues.projectId, projectId)];
  if (filters.q) {
    conditions.push(
      or(
        ilike(issues.issueKey, `%${filters.q}%`),
        ilike(issues.title, `%${filters.q}%`),
      )!,
    );
  }
  if (filters.assigneeId) {
    conditions.push(eq(issues.assigneeId, filters.assigneeId));
  }
  if (filters.priority) {
    conditions.push(eq(issues.priority, filters.priority));
  }
  if (filters.type) {
    conditions.push(eq(issues.type, filters.type));
  }
  if (filters.statusId) {
    conditions.push(eq(issues.statusId, filters.statusId));
  }
  if (filters.blocked === "true") {
    conditions.push(eq(issues.isBlocked, true));
  }
  if (filters.blocked === "false") {
    conditions.push(eq(issues.isBlocked, false));
  }
  if (filters.dueDate) {
    conditions.push(eq(issues.dueDate, filters.dueDate));
  }

  return db
    .select({
      id: issues.id,
      issueKey: issues.issueKey,
      title: issues.title,
      type: issues.type,
      priority: issues.priority,
      statusId: issues.statusId,
      statusName: workflowStatuses.name,
      assigneeId: issues.assigneeId,
      assigneeName: user.name,
      parentId: issues.parentId,
      isBlocked: issues.isBlocked,
      dueDate: issues.dueDate,
      storyPoints: issues.storyPoints,
      updatedAt: issues.updatedAt,
    })
    .from(issues)
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .leftJoin(user, eq(issues.assigneeId, user.id))
    .where(and(...conditions))
    .orderBy(desc(issues.updatedAt));
}

export async function getIssueById(id: string) {
  const [row] = await db.select().from(issues).where(eq(issues.id, id)).limit(1);
  return row ?? null;
}

export async function getIssueDetail(id: string) {
  const [row] = await db
    .select({
      id: issues.id,
      projectId: issues.projectId,
      issueKey: issues.issueKey,
      title: issues.title,
      description: issues.description,
      type: issues.type,
      priority: issues.priority,
      statusId: issues.statusId,
      statusName: workflowStatuses.name,
      parentId: issues.parentId,
      assigneeId: issues.assigneeId,
      reporterId: issues.reporterId,
      storyPoints: issues.storyPoints,
      estimateMinutes: issues.estimateMinutes,
      remainingEstimateMinutes: issues.remainingEstimateMinutes,
      isBlocked: issues.isBlocked,
      blockerReason: issues.blockerReason,
      startDate: issues.startDate,
      dueDate: issues.dueDate,
      acceptanceCriteria: issues.acceptanceCriteria,
      definitionOfDone: issues.definitionOfDone,
      technicalNotes: issues.technicalNotes,
      businessRequirements: issues.businessRequirements,
      reproductionSteps: issues.reproductionSteps,
      expectedBehavior: issues.expectedBehavior,
      actualBehavior: issues.actualBehavior,
      environment: issues.environment,
      resolution: issues.resolution,
      resolutionNotes: issues.resolutionNotes,
      businessValue: issues.businessValue,
      risk: issues.risk,
      complexity: issues.complexity,
      sprintId: issues.sprintId,
      createdAt: issues.createdAt,
      updatedAt: issues.updatedAt,
      assigneeName: user.name,
    })
    .from(issues)
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .leftJoin(user, eq(issues.assigneeId, user.id))
    .where(eq(issues.id, id))
    .limit(1);
  return row ?? null;
}

export async function listIssueChildren(parentId: string) {
  return db
    .select({
      id: issues.id,
      issueKey: issues.issueKey,
      title: issues.title,
      type: issues.type,
      statusName: workflowStatuses.name,
    })
    .from(issues)
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .where(eq(issues.parentId, parentId))
    .orderBy(asc(issues.issueKey));
}

export async function listProjectIssueParents(projectId: string) {
  return db
    .select({
      id: issues.id,
      parentId: issues.parentId,
      issueKey: issues.issueKey,
      title: issues.title,
    })
    .from(issues)
    .where(eq(issues.projectId, projectId));
}

export async function listIssueComments(issueId: string) {
  return db
    .select({
      id: issueComments.id,
      parentId: issueComments.parentId,
      body: issueComments.body,
      authorId: issueComments.authorId,
      editedAt: issueComments.editedAt,
      deletedAt: issueComments.deletedAt,
      createdAt: issueComments.createdAt,
      authorName: user.name,
    })
    .from(issueComments)
    .innerJoin(user, eq(issueComments.authorId, user.id))
    .where(eq(issueComments.issueId, issueId))
    .orderBy(asc(issueComments.createdAt)).then((rows) =>
      rows.map((row) => ({
        ...row,
        body: row.deletedAt ? "This comment was deleted." : row.body,
      })),
    );
}

export async function listIssueActivity(issueId: string) {
  return db
    .select({
      id: activityLogs.id,
      action: activityLogs.action,
      meta: activityLogs.meta,
      createdAt: activityLogs.createdAt,
      actorName: user.name,
    })
    .from(activityLogs)
    .leftJoin(user, eq(activityLogs.actorId, user.id))
    .where(eq(activityLogs.issueId, issueId))
    .orderBy(desc(activityLogs.createdAt));
}

export async function listAssignedIssues(userId: string) {
  return db
    .select({
      id: issues.id,
      projectId: issues.projectId,
      issueKey: issues.issueKey,
      title: issues.title,
      type: issues.type,
      priority: issues.priority,
      statusName: workflowStatuses.name,
      dueDate: issues.dueDate,
      isBlocked: issues.isBlocked,
      projectName: projects.name,
      parentId: issues.parentId,
    })
    .from(issues)
    .innerJoin(projects, eq(issues.projectId, projects.id))
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .where(and(eq(issues.assigneeId, userId), isNull(projects.archivedAt)))
    .orderBy(asc(issues.dueDate), desc(issues.updatedAt));
}

export async function countProjectIssuesByStatus(projectId: string) {
  return db
    .select({
      statusId: issues.statusId,
      statusName: workflowStatuses.name,
      count: sql<number>`count(*)::int`,
    })
    .from(issues)
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .where(eq(issues.projectId, projectId))
    .groupBy(issues.statusId, workflowStatuses.name);
}

export async function writeActivityLog(input: {
  issueId?: string | null;
  actorId?: string | null;
  entityType: string;
  entityId: string;
  action: string;
  meta?: unknown;
}) {
  await db.insert(activityLogs).values({
    issueId: input.issueId ?? null,
    actorId: input.actorId ?? null,
    entityType: input.entityType,
    entityId: input.entityId,
    action: input.action,
    meta: input.meta ?? null,
  });
}
