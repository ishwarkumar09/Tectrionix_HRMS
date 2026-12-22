import { and, asc, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  employees,
  holidays,
  issues,
  leaveRequests,
  projectMembers,
  sprintCommitmentSnapshots,
  sprintDailySnapshots,
  sprintIssueHistory,
  sprintScopeChanges,
  sprints,
  user,
  workflowStatuses,
} from "@/db/schema";
import type { SprintStatus } from "@/lib/project-constants";

export type SprintIssueRow = {
  id: string;
  issueKey: string;
  title: string;
  type: string;
  priority: string;
  statusId: string;
  statusName: string;
  statusCategory: string;
  sprintId: string | null;
  assigneeId?: string | null;
  assigneeName: string | null;
  storyPoints: number | null;
  estimateMinutes?: number | null;
  dueDate?: string | null;
  isBlocked: boolean;
  rankOrder: string;
  parentId?: string | null;
  childCount?: number;
  completedDescendants?: number;
  totalDescendants?: number;
  progressPercent?: number;
};

const sprintIssueSelect = {
  id: issues.id,
  issueKey: issues.issueKey,
  title: issues.title,
  type: issues.type,
  priority: issues.priority,
  statusId: issues.statusId,
  statusName: workflowStatuses.name,
  statusCategory: workflowStatuses.category,
  sprintId: issues.sprintId,
  assigneeId: issues.assigneeId,
  assigneeName: user.name,
  storyPoints: issues.storyPoints,
  estimateMinutes: issues.estimateMinutes,
  dueDate: issues.dueDate,
  isBlocked: issues.isBlocked,
  rankOrder: issues.rankOrder,
  parentId: issues.parentId,
};

export async function listProjectSprints(projectId: string) {
  const rows = await db
    .select()
    .from(sprints)
    .where(eq(sprints.projectId, projectId))
    .orderBy(asc(sprints.startDate), asc(sprints.createdAt));
  return rows.map((row) => ({ ...row, status: row.status as SprintStatus }));
}

export async function getSprintById(id: string) {
  const [row] = await db.select().from(sprints).where(eq(sprints.id, id)).limit(1);
  return row ? { ...row, status: row.status as SprintStatus } : null;
}

export async function getActiveSprint(projectId: string) {
  const [row] = await db
    .select()
    .from(sprints)
    .where(and(eq(sprints.projectId, projectId), eq(sprints.status, "ACTIVE")))
    .limit(1);
  return row ? { ...row, status: row.status as SprintStatus } : null;
}

export async function getNextPlannedSprint(projectId: string, excludeSprintId?: string) {
  const rows = await db
    .select()
    .from(sprints)
    .where(and(eq(sprints.projectId, projectId), eq(sprints.status, "PLANNED")))
    .orderBy(asc(sprints.startDate), asc(sprints.createdAt));
  const next = rows.find((row) => row.id !== excludeSprintId) ?? null;
  return next ? { ...next, status: next.status as SprintStatus } : null;
}

export async function listProjectPlanningIssues(projectId: string) {
  return db
    .select(sprintIssueSelect)
    .from(issues)
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .leftJoin(user, eq(issues.assigneeId, user.id))
    .where(eq(issues.projectId, projectId))
    .orderBy(asc(issues.rankOrder), asc(issues.issueKey));
}

export async function listBacklogIssues(projectId: string) {
  return db
    .select(sprintIssueSelect)
    .from(issues)
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .leftJoin(user, eq(issues.assigneeId, user.id))
    .where(and(eq(issues.projectId, projectId), isNull(issues.sprintId)))
    .orderBy(asc(issues.rankOrder), asc(issues.issueKey));
}

export async function listSprintIssues(sprintId: string) {
  return db
    .select(sprintIssueSelect)
    .from(issues)
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .leftJoin(user, eq(issues.assigneeId, user.id))
    .where(eq(issues.sprintId, sprintId))
    .orderBy(asc(issues.rankOrder), asc(issues.issueKey));
}

export async function listSprintHistory(sprintId: string) {
  return db
    .select()
    .from(sprintIssueHistory)
    .where(eq(sprintIssueHistory.sprintId, sprintId))
    .orderBy(asc(sprintIssueHistory.issueKey));
}

export async function sumSprintStoryPoints(sprintId: string) {
  const [row] = await db
    .select({
      points: sql<number>`coalesce(sum(${issues.storyPoints}), 0)::int`,
    })
    .from(issues)
    .where(eq(issues.sprintId, sprintId));
  return row?.points ?? 0;
}

export async function listCompletedSprints(projectId: string) {
  const rows = await db
    .select()
    .from(sprints)
    .where(and(eq(sprints.projectId, projectId), eq(sprints.status, "COMPLETED")))
    .orderBy(desc(sprints.completedAt), desc(sprints.updatedAt));
  return rows.map((row) => ({ ...row, status: row.status as SprintStatus }));
}

export async function listSprintCommitment(sprintId: string) {
  return db
    .select()
    .from(sprintCommitmentSnapshots)
    .where(eq(sprintCommitmentSnapshots.sprintId, sprintId))
    .orderBy(asc(sprintCommitmentSnapshots.issueKey));
}

export async function listSprintScopeChanges(sprintId: string) {
  return db
    .select()
    .from(sprintScopeChanges)
    .where(eq(sprintScopeChanges.sprintId, sprintId))
    .orderBy(desc(sprintScopeChanges.createdAt));
}

export async function listSprintDailySnapshots(sprintId: string) {
  return db
    .select()
    .from(sprintDailySnapshots)
    .where(eq(sprintDailySnapshots.sprintId, sprintId))
    .orderBy(asc(sprintDailySnapshots.snapshotDate));
}

export async function listOrganizationHolidays(startDate: string, endDate: string) {
  return db
    .select({ holidayDate: holidays.holidayDate, name: holidays.name })
    .from(holidays)
    .where(and(gte(holidays.holidayDate, startDate), lte(holidays.holidayDate, endDate)));
}

export async function listApprovedLeaveForUsers(userIds: string[], startDate: string, endDate: string) {
  if (userIds.length === 0) {
    return [];
  }
  return db
    .select({
      userId: employees.userId,
      startDate: leaveRequests.startDate,
      endDate: leaveRequests.endDate,
      isHalfDay: leaveRequests.isHalfDay,
      employmentType: employees.employmentType,
    })
    .from(leaveRequests)
    .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
    .where(
      and(
        inArray(employees.userId, userIds),
        eq(leaveRequests.status, "APPROVED"),
        lte(leaveRequests.startDate, endDate),
        gte(leaveRequests.endDate, startDate),
      ),
    );
}

export async function listProjectMemberCapacityPeople(projectId: string) {
  return db
    .select({
      userId: projectMembers.userId,
      role: projectMembers.role,
      name: user.name,
      employmentType: employees.employmentType,
    })
    .from(projectMembers)
    .innerJoin(user, eq(projectMembers.userId, user.id))
    .leftJoin(employees, eq(employees.userId, user.id))
    .where(eq(projectMembers.projectId, projectId))
    .orderBy(asc(user.name));
}
