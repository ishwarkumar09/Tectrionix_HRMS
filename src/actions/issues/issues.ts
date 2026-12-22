"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { issueComments, issues, projects } from "@/db/schema";
import { getProjectHierarchySnapshot } from "@/db/queries/issue-hierarchy";
import { getIssueCommentById } from "@/db/queries/collaboration";
import {
  getIssueById,
  getProjectById,
  getProjectMembership,
  getWorkflowStatusById,
  listWorkflowStatuses,
  writeActivityLog,
} from "@/db/queries/projects";
import { getSprintById } from "@/db/queries/sprints";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { writeAuditLog } from "@/lib/audit";
import { getOrganizationTimezone } from "@/lib/organization";
import { requireAuth } from "@/lib/permissions";
import { recordSprintScopeChange, writeDailySprintSnapshot } from "@/services/sprints/snapshots";
import {
  canAssignIssue,
  canCommentOnIssue,
  canCreateIssue,
  canDeleteIssue,
  canUpdateIssue,
} from "@/lib/project-access";
import { formatIssueKey, nextIssueRank } from "@/lib/project-constants";
import {
  notifyIssueAssigned,
  notifyIssueCommented,
  notifyIssueStatusChanged,
} from "@/services/notifications/events";
import {
  IncompleteDescendantsError,
  HierarchyError,
  applyParentAndSprint,
  assertParentCompletionAllowed,
  assertValidParentLink,
  inheritedSprintId,
  withProjectIssueLock,
} from "@/services/issues/hierarchy";
import {
  issueAssigneeSchema,
  issueBlockerSchema,
  issueCommentSchema,
  issueLinkSchema,
  issueStatusSchema,
  issueUpdateSchema,
  issueWriteSchema,
} from "@/lib/validators/projects";
import { assertIssueWorkflowTransition } from "@/actions/work/foundation";
import { recordCommentCollaboration } from "@/actions/collaboration/collaboration";

function issueFormValues(formData: FormData) {
  return {
    projectId: formData.get("projectId"),
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    type: formData.get("type"),
    priority: formData.get("priority") ?? "MEDIUM",
    statusId: formData.get("statusId") ?? "",
    parentId: formData.get("parentId") ?? "",
    assigneeId: formData.get("assigneeId") ?? "",
    storyPoints: formData.get("storyPoints") ?? "",
    estimateMinutes: formData.get("estimateMinutes") ?? "",
    remainingEstimateMinutes: formData.get("remainingEstimateMinutes") ?? "",
    startDate: formData.get("startDate") ?? "",
    dueDate: formData.get("dueDate") ?? "",
    acceptanceCriteria: formData.get("acceptanceCriteria") ?? "",
    definitionOfDone: formData.get("definitionOfDone") ?? "",
    technicalNotes: formData.get("technicalNotes") ?? "",
    businessRequirements: formData.get("businessRequirements") ?? "",
    reproductionSteps: formData.get("reproductionSteps") ?? "",
    expectedBehavior: formData.get("expectedBehavior") ?? "",
    actualBehavior: formData.get("actualBehavior") ?? "",
    environment: formData.get("environment") ?? "",
    resolution: formData.get("resolution") ?? "",
    resolutionNotes: formData.get("resolutionNotes") ?? "",
    businessValue: formData.get("businessValue") ?? "",
    risk: formData.get("risk") ?? "",
    complexity: formData.get("complexity") ?? "",
  };
}

function revalidateIssue(projectId: string) {
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/board`);
  revalidatePath(`/projects/${projectId}/standup`);
  revalidatePath(`/projects/${projectId}/backlog`);
  revalidatePath("/my-work");
  revalidatePath("/");
}

function hierarchyFailure(error: unknown, fallback: string): ActionResult<never> {
  if (error instanceof IncompleteDescendantsError) {
    return fail(error.message, {
      code: "INCOMPLETE_DESCENDANTS",
      incompleteDescendants: error.incompleteDescendants,
    });
  }
  if (error instanceof HierarchyError) {
    return fail(error.message);
  }
  return fail(error instanceof Error ? error.message : fallback);
}

async function loadIssueActor(issueId: string) {
  const actor = await requireAuth();
  const issue = await getIssueById(issueId);
  if (!issue) {
    throw new Error("Issue not found.");
  }
  const membership = await getProjectMembership(issue.projectId, actor.id);
  return { actor, issue, role: membership?.role ?? null };
}

export async function createIssueAction(
  formData: FormData,
): Promise<ActionResult<{ id: string; issueKey: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = issueWriteSchema.safeParse(issueFormValues(formData));
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid issue.");
    }

    const project = await getProjectById(parsed.data.projectId);
    if (!project || project.archivedAt) {
      return fail("Project not found.");
    }
    const membership = await getProjectMembership(project.id, actor.id);
    if (!canCreateIssue(actor, membership?.role ?? null)) {
      return fail("You do not have permission to create issues in this project.");
    }
    if (parsed.data.assigneeId && !canAssignIssue(actor, membership?.role ?? null)) {
      return fail("You do not have permission to assign issues.");
    }

    const statuses = await listWorkflowStatuses(project.id);
    const statusId = parsed.data.statusId ?? statuses[0]?.id;
    const status = statusId ? await getWorkflowStatusById(statusId) : null;
    if (!status || status.projectId !== project.id) {
      return fail("Choose a workflow status from this project.");
    }

    const created = await withProjectIssueLock(project.id, async (tx, locked) => {
      const parent = assertValidParentLink({
        issueId: null,
        parentId: parsed.data.parentId,
        projectId: project.id,
        locked,
      });
      const parentSprint = parent
        ? locked.find((row) => row.id === parent.id)?.sprintId ?? null
        : null;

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
      const [issue] = await tx
        .insert(issues)
        .values({
          projectId: project.id,
          issueKey,
          title: parsed.data.title,
          description: parsed.data.description,
          type: parsed.data.type,
          priority: parsed.data.priority,
          statusId: status.id,
          parentId: parsed.data.parentId ?? null,
          sprintId: inheritedSprintId(
            parent ? { sprintId: parentSprint } : null,
            null,
          ),
          assigneeId: parsed.data.assigneeId ?? null,
          reporterId: actor.id,
          storyPoints: parsed.data.storyPoints,
          estimateMinutes: parsed.data.estimateMinutes,
          remainingEstimateMinutes: parsed.data.remainingEstimateMinutes,
          startDate: parsed.data.startDate,
          dueDate: parsed.data.dueDate,
          acceptanceCriteria: parsed.data.acceptanceCriteria,
          definitionOfDone: parsed.data.definitionOfDone,
          technicalNotes: parsed.data.technicalNotes,
          businessRequirements: parsed.data.businessRequirements,
          reproductionSteps: parsed.data.reproductionSteps,
          expectedBehavior: parsed.data.expectedBehavior,
          actualBehavior: parsed.data.actualBehavior,
          environment: parsed.data.environment,
          resolution: parsed.data.resolution,
          resolutionNotes: parsed.data.resolutionNotes,
          businessValue: parsed.data.businessValue,
          risk: parsed.data.risk,
          complexity: parsed.data.complexity,
          rankOrder: nextIssueRank(),
        })
        .returning({ id: issues.id, issueKey: issues.issueKey });
      return { issue, parent };
    });

    await writeActivityLog({
      issueId: created.issue.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: created.issue.id,
      action: created.parent ? "issue.child_created" : "issue.created",
      meta: {
        issueKey: created.issue.issueKey,
        title: parsed.data.title,
        parentId: parsed.data.parentId ?? null,
      },
    });
    if (created.parent) {
      await writeActivityLog({
        issueId: created.parent.id,
        actorId: actor.id,
        entityType: "issue",
        entityId: created.parent.id,
        action: "issue.child_created",
        meta: { childId: created.issue.id, childKey: created.issue.issueKey },
      });
    }
    await writeAuditLog({
      actorId: actor.id,
      action: created.parent ? "issue.child_created" : "issue.created",
      entityType: "issue",
      entityId: created.issue.id,
      afterData: { ...parsed.data, issueKey: created.issue.issueKey },
    });
    await notifyIssueAssigned({
      actorId: actor.id,
      issueId: created.issue.id,
      issueKey: created.issue.issueKey,
      title: parsed.data.title,
      assigneeId: parsed.data.assigneeId ?? null,
    });
    const { dispatchProjectWorkflow } = await import("@/services/automation/engine");
    await dispatchProjectWorkflow({
      trigger: "issue.created",
      projectId: project.id,
      entityType: "issue",
      entityId: created.issue.id,
      actorUserId: actor.id,
      payload: {
        issueKey: created.issue.issueKey,
        type: parsed.data.type,
        priority: parsed.data.priority,
        status: status.name,
        assigneeId: parsed.data.assigneeId ?? "",
      },
    });
    revalidateIssue(project.id);
    return ok(created.issue);
  } catch (error) {
    return hierarchyFailure(error, "Unable to create issue.");
  }
}

export async function updateIssueAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = issueUpdateSchema.safeParse({
      ...issueFormValues(formData),
      issueId: formData.get("issueId"),
      statusId: formData.get("statusId"),
      acknowledgeIncompleteDescendants:
        formData.get("acknowledgeIncompleteDescendants") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid issue.");
    }

    const issue = await getIssueById(parsed.data.issueId);
    if (!issue) {
      return fail("Issue not found.");
    }
    const membership = await getProjectMembership(issue.projectId, actor.id);
    if (!canUpdateIssue(actor, membership?.role ?? null, issue)) {
      return fail("You do not have permission to update this issue.");
    }
    if (
      (parsed.data.assigneeId ?? null) !== issue.assigneeId &&
      !canAssignIssue(actor, membership?.role ?? null)
    ) {
      return fail("You do not have permission to assign issues.");
    }
    const status = await getWorkflowStatusById(parsed.data.statusId);
    if (!status || status.projectId !== issue.projectId) {
      return fail("Choose a workflow status from this project.");
    }
    const currentStatus = await getWorkflowStatusById(issue.statusId);
    if (!currentStatus) {
      return fail("Current workflow status was not found.");
    }
    try {
      await assertIssueWorkflowTransition(issue.projectId, issue.statusId, status.id);
    } catch (error) {
      return fail(error instanceof Error ? error.message : "Invalid workflow transition.");
    }

    const snapshot = await getProjectHierarchySnapshot(issue.projectId);
    assertParentCompletionAllowed({
      issueId: issue.id,
      nextCategory: status.category,
      currentCategory: currentStatus.category,
      acknowledged: parsed.data.acknowledgeIncompleteDescendants,
      rows: snapshot.rows,
    });

    const nextParentId = parsed.data.parentId ?? null;
    const parentChanged = nextParentId !== issue.parentId;
    if (parentChanged && !canUpdateIssue(actor, membership?.role ?? null, issue)) {
      return fail("You do not have permission to update this issue.");
    }

    const result = await withProjectIssueLock(issue.projectId, async (tx, locked) => {
      const parent = assertValidParentLink({
        issueId: issue.id,
        parentId: nextParentId ?? undefined,
        projectId: issue.projectId,
        locked,
      });
      const nextSprintId = parent
        ? locked.find((row) => row.id === parent.id)?.sprintId ?? null
        : issue.sprintId;

      await tx
        .update(issues)
        .set({
          title: parsed.data.title,
          description: parsed.data.description,
          type: parsed.data.type,
          priority: parsed.data.priority,
          statusId: parsed.data.statusId,
          parentId: nextParentId,
          assigneeId: parsed.data.assigneeId ?? null,
          storyPoints: parsed.data.storyPoints,
          estimateMinutes: parsed.data.estimateMinutes,
          remainingEstimateMinutes: parsed.data.remainingEstimateMinutes,
          startDate: parsed.data.startDate,
          dueDate: parsed.data.dueDate,
          acceptanceCriteria: parsed.data.acceptanceCriteria,
          definitionOfDone: parsed.data.definitionOfDone,
          technicalNotes: parsed.data.technicalNotes,
          businessRequirements: parsed.data.businessRequirements,
          reproductionSteps: parsed.data.reproductionSteps,
          expectedBehavior: parsed.data.expectedBehavior,
          actualBehavior: parsed.data.actualBehavior,
          environment: parsed.data.environment,
          resolution: parsed.data.resolution,
          resolutionNotes: parsed.data.resolutionNotes,
          businessValue: parsed.data.businessValue,
          risk: parsed.data.risk,
          complexity: parsed.data.complexity,
          sprintId: parentChanged ? nextSprintId : issue.sprintId,
          updatedAt: new Date(),
        })
        .where(eq(issues.id, issue.id));

      let descendantIds: string[] = [];
      if (parentChanged) {
        descendantIds = await applyParentAndSprint({
          tx,
          issueId: issue.id,
          parentId: nextParentId,
          sprintId: parent ? nextSprintId : issue.sprintId,
          locked,
        });
      }
      return { descendantIds, nextSprintId };
    });

    await writeActivityLog({
      issueId: issue.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: issue.id,
      action: parentChanged ? "issue.parent_changed" : "issue.updated",
      meta: {
        title: parsed.data.title,
        statusId: parsed.data.statusId,
        fromParentId: issue.parentId,
        toParentId: nextParentId,
        descendantCount: result.descendantIds.length,
      },
    });
    if (
      status.category === "DONE" &&
      currentStatus.category !== "DONE" &&
      parsed.data.acknowledgeIncompleteDescendants
    ) {
      const progress = snapshot.progressById.get(issue.id);
      if (progress && progress.incompleteDescendants > 0) {
        await writeActivityLog({
          issueId: issue.id,
          actorId: actor.id,
          entityType: "issue",
          entityId: issue.id,
          action: "issue.completed_with_open_descendants",
          meta: { incompleteDescendants: progress.incompleteDescendants },
        });
      }
    }
    await writeAuditLog({
      actorId: actor.id,
      action: parentChanged ? "issue.parent_changed" : "issue.updated",
      entityType: "issue",
      entityId: issue.id,
      beforeData: {
        title: issue.title,
        statusId: issue.statusId,
        parentId: issue.parentId,
        assigneeId: issue.assigneeId,
      },
      afterData: {
        title: parsed.data.title,
        statusId: parsed.data.statusId,
        parentId: nextParentId,
        assigneeId: parsed.data.assigneeId ?? null,
      },
    });
    if ((parsed.data.assigneeId ?? null) !== issue.assigneeId) {
      await notifyIssueAssigned({
        actorId: actor.id,
        issueId: issue.id,
        issueKey: issue.issueKey,
        title: parsed.data.title,
        assigneeId: parsed.data.assigneeId ?? null,
      });
    }
    if (issue.sprintId) {
      const sprint = await getSprintById(issue.sprintId);
      if (sprint?.status === "ACTIVE") {
        if ((parsed.data.assigneeId ?? null) !== issue.assigneeId) {
          await recordSprintScopeChange({
            sprintId: sprint.id,
            issueId: issue.id,
            issueKey: issue.issueKey,
            changeType: "REASSIGNED",
            actorId: actor.id,
            beforePoints: issue.storyPoints,
            afterPoints: parsed.data.storyPoints,
          });
        }
        if ((parsed.data.storyPoints ?? null) !== (issue.storyPoints ?? null)) {
          await recordSprintScopeChange({
            sprintId: sprint.id,
            issueId: issue.id,
            issueKey: issue.issueKey,
            changeType: "ESTIMATE_CHANGED",
            actorId: actor.id,
            beforePoints: issue.storyPoints,
            afterPoints: parsed.data.storyPoints,
          });
        }
        const project = await getProjectById(issue.projectId);
        const timezone = await getOrganizationTimezone();
        await writeDailySprintSnapshot({
          sprintId: sprint.id,
          snapshotDate: getLocalWorkDate(new Date(), timezone),
          aggregation: project?.capacityAggregation ?? "ALL_ISSUES",
        });
      }
    }
    await notifyIssueStatusChanged({
      actorId: actor.id,
      issueId: issue.id,
      issueKey: issue.issueKey,
      title: parsed.data.title,
      assigneeId: parsed.data.assigneeId ?? issue.assigneeId,
      reporterId: issue.reporterId,
      fromStatusId: issue.statusId,
      toStatusId: parsed.data.statusId,
      toStatusName: status.name,
    });
    const { dispatchProjectWorkflow } = await import("@/services/automation/engine");
    await dispatchProjectWorkflow({
      trigger: "issue.updated",
      projectId: issue.projectId,
      entityType: "issue",
      entityId: issue.id,
      actorUserId: actor.id,
      payload: {
        issueKey: issue.issueKey,
        status: status.name,
        priority: parsed.data.priority,
        assigneeId: parsed.data.assigneeId ?? "",
      },
    });
    if (parsed.data.statusId !== issue.statusId) {
      await dispatchProjectWorkflow({
        trigger: "issue.status_changed",
        projectId: issue.projectId,
        entityType: "issue",
        entityId: issue.id,
        actorUserId: actor.id,
        payload: { issueKey: issue.issueKey, status: status.name },
      });
    }
    if ((parsed.data.assigneeId ?? null) !== issue.assigneeId) {
      await dispatchProjectWorkflow({
        trigger: "issue.assigned",
        projectId: issue.projectId,
        entityType: "issue",
        entityId: issue.id,
        actorUserId: actor.id,
        payload: { issueKey: issue.issueKey, assigneeId: parsed.data.assigneeId ?? "" },
      });
    }
    if (parsed.data.priority !== issue.priority) {
      await dispatchProjectWorkflow({
        trigger: "issue.priority_changed",
        projectId: issue.projectId,
        entityType: "issue",
        entityId: issue.id,
        actorUserId: actor.id,
        payload: { issueKey: issue.issueKey, priority: parsed.data.priority },
      });
    }
    revalidateIssue(issue.projectId);
    return ok({ id: issue.id });
  } catch (error) {
    return hierarchyFailure(error, "Unable to update issue.");
  }
}

export async function linkIssueToParentAction(input: {
  parentId: string;
  issueId: string;
}): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = issueLinkSchema.safeParse(input);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid link.");
    }
    const { actor, issue, role } = await loadIssueActor(parsed.data.issueId);
    if (!canUpdateIssue(actor, role, issue)) {
      return fail("You do not have permission to update this issue.");
    }
    const parent = await getIssueById(parsed.data.parentId);
    if (!parent || parent.projectId !== issue.projectId) {
      return fail("Parent issue must belong to the same project.");
    }

    const descendantIds = await withProjectIssueLock(issue.projectId, async (tx, locked) => {
      assertValidParentLink({
        issueId: issue.id,
        parentId: parent.id,
        projectId: issue.projectId,
        locked,
      });
      const lockedParent = locked.find((row) => row.id === parent.id);
      return applyParentAndSprint({
        tx,
        issueId: issue.id,
        parentId: parent.id,
        sprintId: lockedParent?.sprintId ?? null,
        locked,
      });
    });

    await writeActivityLog({
      issueId: issue.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: issue.id,
      action: "issue.linked",
      meta: { parentId: parent.id, parentKey: parent.issueKey, descendantCount: descendantIds.length },
    });
    await writeActivityLog({
      issueId: parent.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: parent.id,
      action: "issue.child_linked",
      meta: { childId: issue.id, childKey: issue.issueKey },
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "issue.linked",
      entityType: "issue",
      entityId: issue.id,
      beforeData: { parentId: issue.parentId, sprintId: issue.sprintId },
      afterData: { parentId: parent.id, descendantCount: descendantIds.length },
    });
    revalidateIssue(issue.projectId);
    return ok({ id: issue.id });
  } catch (error) {
    return hierarchyFailure(error, "Unable to link issue.");
  }
}

export async function unlinkIssueFromParentAction(
  issueId: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const { actor, issue, role } = await loadIssueActor(issueId);
    if (!canUpdateIssue(actor, role, issue)) {
      return fail("You do not have permission to update this issue.");
    }
    if (!issue.parentId) {
      return fail("This issue is not linked to a parent.");
    }
    const parentId = issue.parentId;

    await withProjectIssueLock(issue.projectId, async (tx) => {
      await tx
        .update(issues)
        .set({ parentId: null, updatedAt: new Date() })
        .where(eq(issues.id, issue.id));
    });

    await writeActivityLog({
      issueId: issue.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: issue.id,
      action: "issue.unlinked",
      meta: { fromParentId: parentId },
    });
    await writeActivityLog({
      issueId: parentId,
      actorId: actor.id,
      entityType: "issue",
      entityId: parentId,
      action: "issue.child_unlinked",
      meta: { childId: issue.id, childKey: issue.issueKey },
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "issue.unlinked",
      entityType: "issue",
      entityId: issue.id,
      beforeData: { parentId },
      afterData: { parentId: null },
    });
    revalidateIssue(issue.projectId);
    return ok({ id: issue.id });
  } catch (error) {
    return hierarchyFailure(error, "Unable to unlink issue.");
  }
}

export async function setIssueStatusAction(input: {
  issueId: string;
  statusId: string;
  acknowledgeIncompleteDescendants?: boolean;
}): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = issueStatusSchema.safeParse(input);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid status update.");
    }
    const { actor, issue, role } = await loadIssueActor(parsed.data.issueId);
    if (!canUpdateIssue(actor, role, issue)) {
      return fail("You do not have permission to update this issue.");
    }
    const status = await getWorkflowStatusById(parsed.data.statusId);
    if (!status || status.projectId !== issue.projectId) {
      return fail("Choose a workflow status from this project.");
    }
    const currentStatus = await getWorkflowStatusById(issue.statusId);
    if (!currentStatus) {
      return fail("Current workflow status was not found.");
    }
    try {
      await assertIssueWorkflowTransition(issue.projectId, issue.statusId, status.id);
    } catch (error) {
      return fail(error instanceof Error ? error.message : "Invalid workflow transition.");
    }
    const snapshot = await getProjectHierarchySnapshot(issue.projectId);
    assertParentCompletionAllowed({
      issueId: issue.id,
      nextCategory: status.category,
      currentCategory: currentStatus.category,
      acknowledged: parsed.data.acknowledgeIncompleteDescendants,
      rows: snapshot.rows,
    });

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
      meta: { fromStatusId: issue.statusId, toStatusId: status.id },
    });
    if (
      status.category === "DONE" &&
      currentStatus.category !== "DONE" &&
      parsed.data.acknowledgeIncompleteDescendants
    ) {
      const progress = snapshot.progressById.get(issue.id);
      if (progress && progress.incompleteDescendants > 0) {
        await writeActivityLog({
          issueId: issue.id,
          actorId: actor.id,
          entityType: "issue",
          entityId: issue.id,
          action: "issue.completed_with_open_descendants",
          meta: { incompleteDescendants: progress.incompleteDescendants },
        });
      }
    }
    await writeAuditLog({
      actorId: actor.id,
      action: "issue.status_changed",
      entityType: "issue",
      entityId: issue.id,
      beforeData: { statusId: issue.statusId },
      afterData: { statusId: status.id },
    });
    await notifyIssueStatusChanged({
      actorId: actor.id,
      issueId: issue.id,
      issueKey: issue.issueKey,
      title: issue.title,
      assigneeId: issue.assigneeId,
      reporterId: issue.reporterId,
      fromStatusId: issue.statusId,
      toStatusId: status.id,
      toStatusName: status.name,
    });
    const { dispatchProjectWorkflow } = await import("@/services/automation/engine");
    await dispatchProjectWorkflow({
      trigger: "issue.status_changed",
      projectId: issue.projectId,
      entityType: "issue",
      entityId: issue.id,
      actorUserId: actor.id,
      payload: { issueKey: issue.issueKey, status: status.name },
    });
    revalidateIssue(issue.projectId);
    return ok({ id: issue.id });
  } catch (error) {
    return hierarchyFailure(error, "Unable to update status.");
  }
}

export async function setIssueAssigneeAction(input: {
  issueId: string;
  assigneeId: string;
}): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = issueAssigneeSchema.safeParse(input);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid assignment.");
    }
    const { actor, issue, role } = await loadIssueActor(parsed.data.issueId);
    if (!canAssignIssue(actor, role)) {
      return fail("You do not have permission to assign issues.");
    }
    const nextAssigneeId = parsed.data.assigneeId ?? null;
    await db
      .update(issues)
      .set({ assigneeId: nextAssigneeId, updatedAt: new Date() })
      .where(eq(issues.id, issue.id));
    await writeActivityLog({
      issueId: issue.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: issue.id,
      action: "issue.assigned",
      meta: { fromAssigneeId: issue.assigneeId, toAssigneeId: nextAssigneeId },
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "issue.assigned",
      entityType: "issue",
      entityId: issue.id,
      beforeData: { assigneeId: issue.assigneeId },
      afterData: { assigneeId: nextAssigneeId },
    });
    await notifyIssueAssigned({
      actorId: actor.id,
      issueId: issue.id,
      issueKey: issue.issueKey,
      title: issue.title,
      assigneeId: nextAssigneeId,
    });
    const { dispatchProjectWorkflow } = await import("@/services/automation/engine");
    await dispatchProjectWorkflow({
      trigger: "issue.assigned",
      projectId: issue.projectId,
      entityType: "issue",
      entityId: issue.id,
      actorUserId: actor.id,
      payload: { issueKey: issue.issueKey, assigneeId: nextAssigneeId ?? "" },
    });
    revalidateIssue(issue.projectId);
    return ok({ id: issue.id });
  } catch (error) {
    return hierarchyFailure(error, "Unable to assign issue.");
  }
}

export async function deleteIssueAction(
  issueId: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const issue = await getIssueById(issueId);
    if (!issue) {
      return fail("Issue not found.");
    }
    const membership = await getProjectMembership(issue.projectId, actor.id);
    if (!canDeleteIssue(actor, membership?.role ?? null)) {
      return fail("You do not have permission to delete this issue.");
    }

    await withProjectIssueLock(issue.projectId, async (tx, locked) => {
      if (locked.some((row) => row.parentId === issue.id)) {
        throw new HierarchyError(
          "Unlink, reassign, or delete child issues before deleting this issue.",
        );
      }
      await tx.delete(issues).where(eq(issues.id, issue.id));
    });

    if (issue.parentId) {
      await writeActivityLog({
        issueId: issue.parentId,
        actorId: actor.id,
        entityType: "issue",
        entityId: issue.parentId,
        action: "issue.child_deleted",
        meta: { childKey: issue.issueKey, childTitle: issue.title },
      });
    }
    await writeAuditLog({
      actorId: actor.id,
      action: "issue.deleted",
      entityType: "issue",
      entityId: issue.id,
      beforeData: { issueKey: issue.issueKey, title: issue.title, parentId: issue.parentId },
    });
    revalidateIssue(issue.projectId);
    return ok({ id: issue.id });
  } catch (error) {
    return hierarchyFailure(error, "Unable to delete issue.");
  }
}

export async function addIssueCommentAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = issueCommentSchema.safeParse({
      issueId: formData.get("issueId"),
      body: formData.get("body"),
      parentId: formData.get("parentId") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid comment.");
    }
    const issue = await getIssueById(parsed.data.issueId);
    if (!issue) {
      return fail("Issue not found.");
    }
    const membership = await getProjectMembership(issue.projectId, actor.id);
    if (!canCommentOnIssue(actor, membership?.role ?? null)) {
      return fail("You do not have permission to comment on this issue.");
    }
    if (parsed.data.parentId) {
      const parent = await getIssueCommentById(parsed.data.parentId);
      if (!parent || parent.issueId !== issue.id || parent.deletedAt) {
        return fail("Reply to a comment on this issue.");
      }
    }
    const [created] = await db
      .insert(issueComments)
      .values({
        issueId: issue.id,
        authorId: actor.id,
        body: parsed.data.body,
        parentId: parsed.data.parentId ?? null,
      })
      .returning({ id: issueComments.id });
    await writeActivityLog({
      issueId: issue.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: issue.id,
      action: "issue.commented",
    });
    await notifyIssueCommented({
      actorId: actor.id,
      actorName: actor.name,
      commentId: created.id,
      issueId: issue.id,
      issueKey: issue.issueKey,
      title: issue.title,
      assigneeId: issue.assigneeId,
      reporterId: issue.reporterId,
      projectId: issue.projectId,
      body: parsed.data.body,
    });
    await recordCommentCollaboration({
      commentId: created.id,
      issueId: issue.id,
      projectId: issue.projectId,
      actorId: actor.id,
      actorName: actor.name,
      issueKey: issue.issueKey,
      body: parsed.data.body,
      skipUserIds: [issue.assigneeId, issue.reporterId].filter((id): id is string => Boolean(id)),
    });
    const { dispatchProjectWorkflow } = await import("@/services/automation/engine");
    await dispatchProjectWorkflow({
      trigger: "comment.added",
      projectId: issue.projectId,
      entityType: "issue",
      entityId: issue.id,
      actorUserId: actor.id,
      payload: { issueKey: issue.issueKey, commentId: created.id },
    });
    revalidateIssue(issue.projectId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to add comment.");
  }
}

export async function setIssueBlockedAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = issueBlockerSchema.safeParse({
      issueId: formData.get("issueId"),
      isBlocked: formData.get("isBlocked") === "true",
      blockerReason: formData.get("blockerReason") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid blocker update.");
    }
    const issue = await getIssueById(parsed.data.issueId);
    if (!issue) {
      return fail("Issue not found.");
    }
    const membership = await getProjectMembership(issue.projectId, actor.id);
    if (!canUpdateIssue(actor, membership?.role ?? null, issue)) {
      return fail("You do not have permission to update this issue.");
    }
    if (parsed.data.isBlocked && !parsed.data.blockerReason) {
      return fail("Enter a blocker reason.");
    }
    await db
      .update(issues)
      .set({
        isBlocked: parsed.data.isBlocked,
        blockerReason: parsed.data.isBlocked ? parsed.data.blockerReason : null,
        updatedAt: new Date(),
      })
      .where(eq(issues.id, issue.id));
    await writeActivityLog({
      issueId: issue.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: issue.id,
      action: parsed.data.isBlocked ? "issue.blocked" : "issue.unblocked",
      meta: { blockerReason: parsed.data.blockerReason },
    });
    revalidateIssue(issue.projectId);
    return ok({ id: issue.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update blocker.");
  }
}
