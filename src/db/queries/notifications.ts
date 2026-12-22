import { and, desc, eq, inArray, isNull, lte, ne } from "drizzle-orm";
import { db } from "@/db";
import {
  employees,
  issues,
  leaveRequests,
  meetings,
  notifications,
  permissions,
  projects,
  rolePermissions,
  sprints,
  user,
  userRoles,
  workflowStatuses,
} from "@/db/schema";
import { notificationHref } from "@/lib/notifications";

export async function listNotificationsForUser(userId: string, limit = 20) {
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(limit);

  const issueIds = rows
    .filter((row) => row.entityType === "issue" && row.entityId)
    .map((row) => row.entityId!);
  const sprintIds = rows
    .filter((row) => row.entityType === "sprint" && row.entityId)
    .map((row) => row.entityId!);
  const meetingIds = rows
    .filter((row) => row.entityType === "meeting" && row.entityId)
    .map((row) => row.entityId!);

  const issueProjects =
    issueIds.length === 0
      ? []
      : await db
          .select({ id: issues.id, projectId: issues.projectId })
          .from(issues)
          .where(inArray(issues.id, issueIds));
  const sprintProjects =
    sprintIds.length === 0
      ? []
      : await db
          .select({ id: sprints.id, projectId: sprints.projectId })
          .from(sprints)
          .where(inArray(sprints.id, sprintIds));

  const meetingProjects =
    meetingIds.length === 0
      ? []
      : await db
          .select({ id: meetings.id, projectId: meetings.projectId })
          .from(meetings)
          .where(inArray(meetings.id, meetingIds));

  const projectByEntity = new Map<string, string>([
    ...issueProjects.map((row) => [row.id, row.projectId] as const),
    ...sprintProjects.map((row) => [row.id, row.projectId] as const),
    ...meetingProjects.map((row) => [row.id, row.projectId] as const),
  ]);

  return rows.map((row) => ({
    ...row,
    href: notificationHref({
      type: row.type,
      entityType: row.entityType,
      entityId: row.entityId,
      projectId: row.entityId ? projectByEntity.get(row.entityId) : null,
    }),
  }));
}

export async function listUserIdsWithPermission(permissionKey: string) {
  const rows = await db
    .select({ userId: userRoles.userId })
    .from(userRoles)
    .innerJoin(rolePermissions, eq(rolePermissions.roleId, userRoles.roleId))
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .innerJoin(user, eq(user.id, userRoles.userId))
    .where(and(eq(permissions.key, permissionKey), eq(user.status, "ACTIVE")));
  return [...new Set(rows.map((row) => row.userId))];
}

export async function listActiveUsersForMentions() {
  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
    })
    .from(user)
    .where(eq(user.status, "ACTIVE"));
}

export async function listDueSoonIssues(today: string, until: string) {
  return db
    .select({
      id: issues.id,
      issueKey: issues.issueKey,
      title: issues.title,
      dueDate: issues.dueDate,
      assigneeId: issues.assigneeId,
      projectId: issues.projectId,
      projectName: projects.name,
      statusCategory: workflowStatuses.category,
    })
    .from(issues)
    .innerJoin(projects, eq(issues.projectId, projects.id))
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .where(
      and(
        isNull(projects.archivedAt),
        ne(workflowStatuses.category, "DONE"),
        lte(issues.dueDate, until),
      ),
    );
}

export async function listPendingLeaveApprovals() {
  return db
    .select({
      id: leaveRequests.id,
      employeeId: leaveRequests.employeeId,
      startDate: leaveRequests.startDate,
      managerId: employees.managerId,
      employeeUserId: employees.userId,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(leaveRequests)
    .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
    .where(eq(leaveRequests.status, "PENDING"));
}
