import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  issueComments,
  issueLabels,
  issues,
  permissions,
  projectLabels,
  projects,
  roleDefinitions,
  rolePermissions,
  user,
  userRoles,
} from "@/db/schema";
import {
  getIssueById,
  getProjectById,
  getProjectMembership,
  getWorkflowStatusById,
  listWorkflowStatuses,
  writeActivityLog,
} from "@/db/queries/projects";
import { listWorkflowTransitions } from "@/db/queries/work";
import type { WorkflowPayload } from "@/services/automation/engine";
import { isWorkflowTransitionAllowed } from "@/lib/workflow-transitions";
import { writeAuditLog } from "@/lib/audit";
import { canAssignIssue, canCommentOnIssue, canUpdateIssue } from "@/lib/project-access";
import { formatIssueKey, ISSUE_PRIORITIES, nextIssueRank } from "@/lib/project-constants";
import type { PermissionKey, SystemRole } from "@/lib/permission-catalog";
import {
  assertValidParentLink,
  inheritedSprintId,
  withProjectIssueLock,
} from "@/services/issues/hierarchy";

async function loadActor(userId: string) {
  const [account] = await db
    .select({
      id: user.id,
      name: user.name,
      status: user.status,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!account || account.status !== "ACTIVE") {
    return null;
  }
  const assignedRoles = await db
    .select({
      roleKey: roleDefinitions.key,
      permissionKey: permissions.key,
    })
    .from(userRoles)
    .innerJoin(roleDefinitions, eq(userRoles.roleId, roleDefinitions.id))
    .leftJoin(rolePermissions, eq(rolePermissions.roleId, roleDefinitions.id))
    .leftJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
    .where(eq(userRoles.userId, account.id));
  return {
    id: account.id,
    name: account.name,
    roles: [...new Set(assignedRoles.map((row) => row.roleKey))] as SystemRole[],
    permissions: [
      ...new Set(
        assignedRoles
          .map((row) => row.permissionKey)
          .filter((key): key is string => Boolean(key)),
      ),
    ] as PermissionKey[],
  };
}

async function loadIssueContext(payload: WorkflowPayload, actorUserId?: string | null) {
  const issueId = payload.issueId || payload.entityId;
  if (!issueId || !actorUserId) {
    return { skipped: true as const, reason: "Issue or actor is missing." };
  }
  const actor = await loadActor(actorUserId);
  const issue = await getIssueById(issueId);
  if (!actor || !issue) {
    return { skipped: true as const, reason: "Issue or actor was not found." };
  }
  const membership = await getProjectMembership(issue.projectId, actor.id);
  return { actor, issue, role: membership?.role ?? null };
}

export async function executeProjectWorkflowAction(input: {
  key: string;
  params: Record<string, string>;
  payload: WorkflowPayload;
  actorUserId?: string | null;
}) {
  const context = await loadIssueContext(input.payload, input.actorUserId);
  if ("skipped" in context) {
    return context;
  }
  const { actor, issue, role } = context;
  const value = (input.params.value || input.params.message || "").trim();

  if (input.key === "issue.assign") {
    if (!canAssignIssue(actor, role)) {
      return { skipped: true, reason: "Actor cannot assign this issue." };
    }
    const assigneeId = value || input.payload.assigneeId;
    if (!assigneeId) {
      return { skipped: true, reason: "No assignee was provided." };
    }
    const membership = await getProjectMembership(issue.projectId, assigneeId);
    if (!membership) {
      return { skipped: true, reason: "Assignee is not a project member." };
    }
    await db
      .update(issues)
      .set({ assigneeId, updatedAt: new Date() })
      .where(eq(issues.id, issue.id));
    await writeActivityLog({
      issueId: issue.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: issue.id,
      action: "issue.assigned",
      meta: { fromAssigneeId: issue.assigneeId, toAssigneeId: assigneeId, source: "automation" },
    });
    return { assigned: assigneeId };
  }

  if (input.key === "issue.status") {
    if (!canUpdateIssue(actor, role, issue)) {
      return { skipped: true, reason: "Actor cannot update this issue." };
    }
    const statuses = await listWorkflowStatuses(issue.projectId);
    const status =
      statuses.find((row) => row.id === value) ??
      statuses.find((row) => row.name.toLowerCase() === value.toLowerCase());
    if (!status) {
      return { skipped: true, reason: "Status was not found in this project." };
    }
    const transitions = await listWorkflowTransitions(issue.projectId);
    if (
      !isWorkflowTransitionAllowed({
        fromStatusId: issue.statusId,
        toStatusId: status.id,
        transitions,
      })
    ) {
      return { skipped: true, reason: "That status change is not allowed by this project's workflow." };
    }
    await db
      .update(issues)
      .set({ statusId: status.id, updatedAt: new Date() })
      .where(eq(issues.id, issue.id));
    await writeActivityLog({
      issueId: issue.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: issue.id,
      action: "issue.status_changed",
      meta: { fromStatusId: issue.statusId, toStatusId: status.id, source: "automation" },
    });
    return { statusId: status.id };
  }

  if (input.key === "issue.priority") {
    if (!canUpdateIssue(actor, role, issue)) {
      return { skipped: true, reason: "Actor cannot update this issue." };
    }
    const priority = value.toUpperCase();
    if (!ISSUE_PRIORITIES.includes(priority as (typeof ISSUE_PRIORITIES)[number])) {
      return { skipped: true, reason: "Priority is not registered." };
    }
    await db
      .update(issues)
      .set({ priority, updatedAt: new Date() })
      .where(eq(issues.id, issue.id));
    await writeActivityLog({
      issueId: issue.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: issue.id,
      action: "issue.priority_changed",
      meta: { from: issue.priority, to: priority, source: "automation" },
    });
    return { priority };
  }

  if (input.key === "issue.label") {
    if (!canUpdateIssue(actor, role, issue)) {
      return { skipped: true, reason: "Actor cannot update this issue." };
    }
    if (!value) {
      return { skipped: true, reason: "Label name is required." };
    }
    const [existing] = await db
      .select()
      .from(projectLabels)
      .where(and(eq(projectLabels.projectId, issue.projectId), eq(projectLabels.name, value)))
      .limit(1);
    const label =
      existing ??
      (
        await db
          .insert(projectLabels)
          .values({ projectId: issue.projectId, name: value })
          .returning()
      )[0];
    await db
      .insert(issueLabels)
      .values({ issueId: issue.id, labelId: label.id })
      .onConflictDoNothing();
    await writeActivityLog({
      issueId: issue.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: issue.id,
      action: "issue.label_added",
      meta: { label: value, source: "automation" },
    });
    return { labelId: label.id };
  }

  if (input.key === "issue.comment") {
    if (!canCommentOnIssue(actor, role)) {
      return { skipped: true, reason: "Actor cannot comment on this issue." };
    }
    if (value.length < 2) {
      return { skipped: true, reason: "Comment text is required." };
    }
    const [created] = await db
      .insert(issueComments)
      .values({
        issueId: issue.id,
        authorId: actor.id,
        body: value,
      })
      .returning({ id: issueComments.id });
    await writeActivityLog({
      issueId: issue.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: issue.id,
      action: "issue.commented",
      meta: { source: "automation" },
    });
    return { commentId: created.id };
  }

  if (input.key === "issue.subtask") {
    if (!canUpdateIssue(actor, role, issue)) {
      return { skipped: true, reason: "Actor cannot create a subtask." };
    }
    const title = value || `Follow up ${issue.issueKey}`;
    const project = await getProjectById(issue.projectId);
    const statuses = await listWorkflowStatuses(issue.projectId);
    const status = statuses[0];
    if (!project || !status) {
      return { skipped: true, reason: "Project workflow is incomplete." };
    }
    const created = await withProjectIssueLock(project.id, async (tx, locked) => {
      assertValidParentLink({
        issueId: null,
        parentId: issue.id,
        projectId: project.id,
        locked,
      });
      const parentSprint = locked.find((row) => row.id === issue.id)?.sprintId ?? null;
      const [updated] = await tx
        .update(projects)
        .set({
          issueCounter: sql`${projects.issueCounter} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(projects.id, project.id))
        .returning({
          issueCounter: projects.issueCounter,
          key: projects.key,
        });
      const issueKey = formatIssueKey(updated.key, updated.issueCounter);
      const [child] = await tx
        .insert(issues)
        .values({
          projectId: project.id,
          issueKey,
          title,
          type: "SUBTASK",
          priority: issue.priority,
          statusId: status.id,
          parentId: issue.id,
          sprintId: inheritedSprintId({ sprintId: parentSprint }, null),
          reporterId: actor.id,
          rankOrder: nextIssueRank(),
        })
        .returning({ id: issues.id, issueKey: issues.issueKey });
      return child;
    });
    await writeActivityLog({
      issueId: created.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: created.id,
      action: "issue.child_created",
      meta: { parentId: issue.id, source: "automation" },
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "issue.child_created",
      entityType: "issue",
      entityId: created.id,
      afterData: { parentId: issue.id, issueKey: created.issueKey, source: "automation" },
    });
    return { issueId: created.id, issueKey: created.issueKey };
  }

  const currentStatus = await getWorkflowStatusById(issue.statusId);
  return { skipped: true, reason: `Action ${input.key} is not a project action.`, status: currentStatus?.name };
}
