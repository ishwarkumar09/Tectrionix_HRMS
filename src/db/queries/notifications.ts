import { and, desc, eq, inArray, isNull, lte, ne } from "drizzle-orm";
import { db } from "@/db";
import {
  emailOutbox,
  issues,
  notificationPreferences,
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
  const rows = (
    await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(limit * 3)
  )
    .filter(
      (row) =>
        row.type.startsWith("issue") ||
        row.type.startsWith("sprint") ||
        row.type.startsWith("project"),
    )
    .slice(0, limit);

  const issueIds = rows
    .filter((row) => row.entityType === "issue" && row.entityId)
    .map((row) => row.entityId!);
  const sprintIds = rows
    .filter((row) => row.entityType === "sprint" && row.entityId)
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

  const projectByEntity = new Map<string, string>([
    ...issueProjects.map((row) => [row.id, row.projectId] as const),
    ...sprintProjects.map((row) => [row.id, row.projectId] as const),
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

export async function getWorkEmailPreference(userId: string) {
  const [row] = await db
    .select({
      email: notificationPreferences.email,
      inApp: notificationPreferences.inApp,
    })
    .from(notificationPreferences)
    .where(
      and(eq(notificationPreferences.userId, userId), eq(notificationPreferences.category, "work")),
    )
    .limit(1);
  return {
    email: row?.email ?? true,
    inApp: row?.inApp ?? true,
  };
}

export async function listEmailOutboxForUser(userId: string, limit = 20) {
  return db
    .select()
    .from(emailOutbox)
    .where(eq(emailOutbox.userId, userId))
    .orderBy(desc(emailOutbox.createdAt))
    .limit(limit);
}

export async function listRecentEmailOutbox(limit = 30) {
  return db
    .select({
      id: emailOutbox.id,
      userId: emailOutbox.userId,
      toEmail: emailOutbox.toEmail,
      subject: emailOutbox.subject,
      body: emailOutbox.body,
      type: emailOutbox.type,
      status: emailOutbox.status,
      error: emailOutbox.error,
      createdAt: emailOutbox.createdAt,
      recipientName: user.name,
    })
    .from(emailOutbox)
    .innerJoin(user, eq(emailOutbox.userId, user.id))
    .orderBy(desc(emailOutbox.createdAt))
    .limit(limit);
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
