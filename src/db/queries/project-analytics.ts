import { and, desc, eq, gte, inArray, isNull, lte, or } from "drizzle-orm";
import { db } from "@/db";
import {
  activityLogs,
  employees,
  issues,
  meetings,
  projectDashboards,
  projectMembers,
  projectMilestones,
  projectReleases,
  projectRisks,
  projects,
  sprints,
  timeEntries,
  user,
  workflowStatuses,
  workflows,
  workflowRuns,
} from "@/db/schema";
export async function listAccessibleProjectIds(userId: string, isAdmin: boolean) {
  if (isAdmin) {
    const rows = await db
      .select({ id: projects.id })
      .from(projects)
      .where(isNull(projects.archivedAt));
    return rows.map((row) => row.id);
  }
  const rows = await db
    .select({ projectId: projectMembers.projectId })
    .from(projectMembers)
    .innerJoin(projects, eq(projectMembers.projectId, projects.id))
    .where(and(eq(projectMembers.userId, userId), isNull(projects.archivedAt)));
  return rows.map((row) => row.projectId);
}

export async function listProjectWorkflows(projectId: string) {
  return db
    .select()
    .from(workflows)
    .where(eq(workflows.projectId, projectId))
    .orderBy(desc(workflows.updatedAt));
}

export async function listProjectWorkflowRuns(projectId: string) {
  return db
    .select({
      id: workflowRuns.id,
      workflowId: workflowRuns.workflowId,
      workflowName: workflows.name,
      status: workflowRuns.status,
      trigger: workflowRuns.trigger,
      attempt: workflowRuns.attempt,
      createdAt: workflowRuns.createdAt,
    })
    .from(workflowRuns)
    .innerJoin(workflows, eq(workflowRuns.workflowId, workflows.id))
    .where(eq(workflows.projectId, projectId))
    .orderBy(desc(workflowRuns.createdAt))
    .limit(50);
}

export async function listProjectDashboards(projectId: string, userId: string) {
  return db
    .select()
    .from(projectDashboards)
    .where(
      and(
        eq(projectDashboards.projectId, projectId),
        or(eq(projectDashboards.ownerId, userId), eq(projectDashboards.visibility, "SHARED")),
      ),
    )
    .orderBy(desc(projectDashboards.updatedAt));
}

export async function getProjectDashboardById(id: string) {
  const [row] = await db.select().from(projectDashboards).where(eq(projectDashboards.id, id)).limit(1);
  return row ?? null;
}

export async function listAnalyticsIssues(projectId: string) {
  return db
    .select({
      id: issues.id,
      issueKey: issues.issueKey,
      title: issues.title,
      type: issues.type,
      priority: issues.priority,
      statusName: workflowStatuses.name,
      statusCategory: workflowStatuses.category,
      assigneeId: issues.assigneeId,
      assigneeName: user.name,
      sprintId: issues.sprintId,
      storyPoints: issues.storyPoints,
      dueDate: issues.dueDate,
      isBlocked: issues.isBlocked,
      createdAt: issues.createdAt,
      updatedAt: issues.updatedAt,
    })
    .from(issues)
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .leftJoin(user, eq(issues.assigneeId, user.id))
    .where(eq(issues.projectId, projectId));
}

export async function listAnalyticsSprints(projectId: string) {
  return db.select().from(sprints).where(eq(sprints.projectId, projectId)).orderBy(desc(sprints.createdAt));
}

export async function listAnalyticsTimeEntries(projectId: string) {
  return db
    .select({
      id: timeEntries.id,
      issueKey: issues.issueKey,
      employee: employees.firstName,
      lastName: employees.lastName,
      startedAt: timeEntries.startedAt,
      durationMinutes: timeEntries.durationMinutes,
      billable: timeEntries.billable,
      status: timeEntries.status,
    })
    .from(timeEntries)
    .innerJoin(issues, eq(timeEntries.issueId, issues.id))
    .innerJoin(employees, eq(timeEntries.employeeId, employees.id))
    .where(and(eq(issues.projectId, projectId), eq(timeEntries.status, "COMPLETED")));
}

export async function listDashboardMeetings(projectId: string, from: Date, to: Date) {
  return db
    .select({
      id: meetings.id,
      title: meetings.title,
      startsAt: meetings.startsAt,
      status: meetings.status,
    })
    .from(meetings)
    .where(and(eq(meetings.projectId, projectId), gte(meetings.startsAt, from), lte(meetings.startsAt, to)))
    .orderBy(meetings.startsAt);
}

export async function listDashboardReleases(projectId: string) {
  return db
    .select({
      id: projectReleases.id,
      name: projectReleases.name,
      version: projectReleases.version,
      status: projectReleases.status,
    })
    .from(projectReleases)
    .where(eq(projectReleases.projectId, projectId))
    .orderBy(desc(projectReleases.createdAt));
}

export async function listDashboardMilestones(projectId: string) {
  return db
    .select({
      id: projectMilestones.id,
      name: projectMilestones.name,
      dueDate: projectMilestones.dueDate,
      status: projectMilestones.status,
    })
    .from(projectMilestones)
    .where(eq(projectMilestones.projectId, projectId))
    .orderBy(projectMilestones.dueDate);
}

export async function listDashboardRisks(projectId: string) {
  return db
    .select({
      id: projectRisks.id,
      title: projectRisks.title,
      status: projectRisks.status,
      probability: projectRisks.probability,
      impact: projectRisks.impact,
    })
    .from(projectRisks)
    .where(eq(projectRisks.projectId, projectId));
}

export async function listDashboardActivity(projectId: string) {
  return db
    .select({
      id: activityLogs.id,
      action: activityLogs.action,
      createdAt: activityLogs.createdAt,
      actorName: user.name,
      issueKey: issues.issueKey,
    })
    .from(activityLogs)
    .leftJoin(issues, eq(activityLogs.issueId, issues.id))
    .leftJoin(user, eq(activityLogs.actorId, user.id))
    .where(eq(issues.projectId, projectId))
    .orderBy(desc(activityLogs.createdAt))
    .limit(12);
}

export async function listReportIssues(projectIds: string[]) {
  if (projectIds.length === 0) {
    return [];
  }
  return db
    .select({
      projectKey: projects.key,
      issueKey: issues.issueKey,
      title: issues.title,
      type: issues.type,
      priority: issues.priority,
      status: workflowStatuses.name,
      assignee: user.name,
      sprint: sprints.name,
      storyPoints: issues.storyPoints,
      dueDate: issues.dueDate,
    })
    .from(issues)
    .innerJoin(projects, eq(issues.projectId, projects.id))
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .leftJoin(user, eq(issues.assigneeId, user.id))
    .leftJoin(sprints, eq(issues.sprintId, sprints.id))
    .where(inArray(issues.projectId, projectIds));
}

export async function listReportSprints(projectIds: string[]) {
  if (projectIds.length === 0) {
    return [];
  }
  return db
    .select({
      projectKey: projects.key,
      name: sprints.name,
      status: sprints.status,
      startDate: sprints.startDate,
      endDate: sprints.endDate,
      committedPoints: sprints.committedPoints,
      completedPoints: sprints.completedPoints,
    })
    .from(sprints)
    .innerJoin(projects, eq(sprints.projectId, projects.id))
    .where(inArray(sprints.projectId, projectIds));
}

export async function listReportTimeEntries(projectIds: string[]) {
  if (projectIds.length === 0) {
    return [];
  }
  return db
    .select({
      projectKey: projects.key,
      issueKey: issues.issueKey,
      firstName: employees.firstName,
      lastName: employees.lastName,
      startedAt: timeEntries.startedAt,
      minutes: timeEntries.durationMinutes,
      billable: timeEntries.billable,
      status: timeEntries.status,
    })
    .from(timeEntries)
    .innerJoin(issues, eq(timeEntries.issueId, issues.id))
    .innerJoin(projects, eq(issues.projectId, projects.id))
    .innerJoin(employees, eq(timeEntries.employeeId, employees.id))
    .where(inArray(issues.projectId, projectIds));
}
