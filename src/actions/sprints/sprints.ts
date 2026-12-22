"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { boardWipLimits, issues, sprintIssueHistory, sprints, workflowStatuses } from "@/db/schema";
import { getIssueById, getProjectById, getProjectMembership, writeActivityLog } from "@/db/queries/projects";
import {
  getActiveSprint,
  getNextPlannedSprint,
  getSprintById,
  listSprintIssues,
} from "@/db/queries/sprints";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { aggregateStoryPoints, sprintDatesAreComplete } from "@/lib/capacity";
import { buildChildrenByParent, collectDescendantIds } from "@/lib/issue-hierarchy";
import {
  HierarchyError,
  syncIssueTreeSprint,
  withProjectIssueLock,
} from "@/services/issues/hierarchy";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { writeAuditLog } from "@/lib/audit";
import { getOrganizationTimezone } from "@/lib/organization";
import { requireAuth } from "@/lib/permissions";
import { canManageProject, canManageSprints, canMoveSprintIssues } from "@/lib/project-access";
import {
  canAssignIssueToSprint,
  canCancelSprint,
  canCompleteSprint,
  canEditSprint,
  canStartSprint,
  resolveUnfinishedDestination,
  splitSprintIssues,
} from "@/lib/sprint-planning";
import { notifySprintEvent } from "@/services/notifications/events";
import {
  recordSprintScopeChange,
  writeCommitmentSnapshot,
  writeDailySprintSnapshot,
} from "@/services/sprints/snapshots";
import {
  boardWipLimitSchema,
  bulkMoveIssuesSchema,
  completeSprintSchema,
  moveIssueSprintSchema,
  sprintUpdateSchema,
  sprintWriteSchema,
} from "@/lib/validators/projects";

function revalidateSprints(projectId: string) {
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/backlog`);
  revalidatePath(`/projects/${projectId}/board`);
  revalidatePath(`/projects/${projectId}/planning`);
  revalidatePath(`/projects/${projectId}/reports`);
  revalidatePath(`/projects/${projectId}/standup`);
  revalidatePath("/my-work");
  revalidatePath("/");
}

function sprintFormValues(formData: FormData) {
  return {
    projectId: formData.get("projectId"),
    name: formData.get("name"),
    goal: formData.get("goal") ?? "",
    startDate: formData.get("startDate") ?? "",
    endDate: formData.get("endDate") ?? "",
    capacityPoints: formData.get("capacityPoints") ?? "40",
    description: formData.get("description") ?? "",
    ownerId: formData.get("ownerId") ?? "",
    durationDays: formData.get("durationDays") ?? "",
    estimationMethod: formData.get("estimationMethod") || "STORY_POINTS",
    planningNotes: formData.get("planningNotes") ?? "",
  };
}

async function requireProjectSprintAccess(projectId: string, manage: boolean) {
  const actor = await requireAuth();
  const project = await getProjectById(projectId);
  if (!project || project.archivedAt) {
    throw new Error("Project not found.");
  }
  const membership = await getProjectMembership(project.id, actor.id);
  const role = membership?.role ?? null;
  if (manage ? !canManageSprints(actor, role) : !canMoveSprintIssues(actor, role)) {
    throw new Error(
      manage
        ? "You do not have permission to manage sprints in this project."
        : "You do not have permission to move issues between sprints.",
    );
  }
  return { actor, project, role };
}

async function recordActiveSprintScope(input: {
  actorId: string;
  issueId: string;
  issueKey: string;
  fromSprintId: string | null;
  toSprintId: string | null;
  storyPoints: number | null;
  reason?: string | null;
}) {
  if (input.fromSprintId && input.fromSprintId !== input.toSprintId) {
    const fromSprint = await getSprintById(input.fromSprintId);
    if (fromSprint?.status === "ACTIVE") {
      await recordSprintScopeChange({
        sprintId: fromSprint.id,
        issueId: input.issueId,
        issueKey: input.issueKey,
        changeType: "REMOVED",
        actorId: input.actorId,
        reason: input.reason,
        beforePoints: input.storyPoints,
        afterPoints: null,
      });
    }
  }
  if (input.toSprintId && input.toSprintId !== input.fromSprintId) {
    const toSprint = await getSprintById(input.toSprintId);
    if (toSprint?.status === "ACTIVE") {
      await recordSprintScopeChange({
        sprintId: toSprint.id,
        issueId: input.issueId,
        issueKey: input.issueKey,
        changeType: "ADDED",
        actorId: input.actorId,
        reason: input.reason,
        beforePoints: null,
        afterPoints: input.storyPoints,
      });
      const project = await getProjectById(toSprint.projectId);
      const timezone = await getOrganizationTimezone();
      await writeDailySprintSnapshot({
        sprintId: toSprint.id,
        snapshotDate: getLocalWorkDate(new Date(), timezone),
        aggregation: project?.capacityAggregation ?? "ALL_ISSUES",
      });
    }
  }
}

export async function createSprintAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = sprintWriteSchema.safeParse(sprintFormValues(formData));
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid sprint.");
    }
    const { actor, project } = await requireProjectSprintAccess(parsed.data.projectId, true);
    const [created] = await db
      .insert(sprints)
      .values({
        projectId: project.id,
        name: parsed.data.name,
        goal: parsed.data.goal,
        description: parsed.data.description,
        ownerId: parsed.data.ownerId ?? null,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        durationDays: parsed.data.durationDays ?? project.defaultSprintDays,
        estimationMethod: parsed.data.estimationMethod,
        planningNotes: parsed.data.planningNotes,
        capacityPoints: parsed.data.capacityPoints,
        status: "PLANNED",
      })
      .returning({ id: sprints.id });
    await writeActivityLog({
      actorId: actor.id,
      entityType: "sprint",
      entityId: created.id,
      action: "sprint.created",
      meta: { name: parsed.data.name },
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "sprint.created",
      entityType: "sprint",
      entityId: created.id,
      afterData: parsed.data,
    });
    const { dispatchProjectWorkflow } = await import("@/services/automation/engine");
    await dispatchProjectWorkflow({
      trigger: "sprint.created",
      projectId: project.id,
      entityType: "sprint",
      entityId: created.id,
      actorUserId: actor.id,
      payload: { sprintName: parsed.data.name },
    });
    revalidateSprints(project.id);
    return ok(created);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create sprint.");
  }
}

export async function updateSprintAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = sprintUpdateSchema.safeParse({
      ...sprintFormValues(formData),
      sprintId: formData.get("sprintId"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid sprint.");
    }
    const { actor, project } = await requireProjectSprintAccess(parsed.data.projectId, true);
    const sprint = await getSprintById(parsed.data.sprintId);
    if (!sprint || sprint.projectId !== project.id) {
      return fail("Sprint not found.");
    }
    if (!canEditSprint(sprint.status)) {
      return fail("Completed sprints cannot be edited.");
    }
    await db
      .update(sprints)
      .set({
        name: parsed.data.name,
        goal: parsed.data.goal,
        description: parsed.data.description,
        ownerId: parsed.data.ownerId ?? null,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        durationDays: parsed.data.durationDays,
        estimationMethod: parsed.data.estimationMethod,
        planningNotes: parsed.data.planningNotes,
        capacityPoints: parsed.data.capacityPoints,
        updatedAt: new Date(),
      })
      .where(eq(sprints.id, sprint.id));
    await writeAuditLog({
      actorId: actor.id,
      action: "sprint.updated",
      entityType: "sprint",
      entityId: sprint.id,
      afterData: parsed.data,
    });
    revalidateSprints(project.id);
    return ok({ id: sprint.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update sprint.");
  }
}

export async function deletePlannedSprintAction(
  sprintId: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const sprint = await getSprintById(sprintId);
    if (!sprint) {
      return fail("Sprint not found.");
    }
    const { actor, project } = await requireProjectSprintAccess(sprint.projectId, true);
    if (sprint.status !== "PLANNED") {
      return fail("Only planned sprints can be deleted.");
    }
    await db.transaction(async (tx) => {
      await tx
        .update(issues)
        .set({ sprintId: null, updatedAt: new Date() })
        .where(eq(issues.sprintId, sprint.id));
      await tx.delete(sprints).where(eq(sprints.id, sprint.id));
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "sprint.deleted",
      entityType: "sprint",
      entityId: sprint.id,
      beforeData: { name: sprint.name, status: sprint.status },
    });
    revalidateSprints(project.id);
    return ok({ id: sprint.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to delete sprint.");
  }
}

export async function cancelPlannedSprintAction(
  sprintId: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const sprint = await getSprintById(sprintId);
    if (!sprint) {
      return fail("Sprint not found.");
    }
    const { actor, project } = await requireProjectSprintAccess(sprint.projectId, true);
    if (!canCancelSprint(sprint.status)) {
      return fail("Only a planned sprint can be cancelled.");
    }
    await db.transaction(async (tx) => {
      await tx
        .update(issues)
        .set({ sprintId: null, updatedAt: new Date() })
        .where(eq(issues.sprintId, sprint.id));
      await tx
        .update(sprints)
        .set({
          status: "CANCELLED",
          cancelledAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(sprints.id, sprint.id));
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "sprint.cancelled",
      entityType: "sprint",
      entityId: sprint.id,
      beforeData: { name: sprint.name, status: sprint.status },
    });
    revalidateSprints(project.id);
    return ok({ id: sprint.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to cancel sprint.");
  }
}

async function moveIssueTreeToSprint(input: {
  issueId: string;
  sprintId: string | null;
  reason?: string | null;
}) {
  const issue = await getIssueById(input.issueId);
  if (!issue) {
    throw new Error("Issue not found.");
  }
  const { actor, project } = await requireProjectSprintAccess(issue.projectId, false);
  if (issue.sprintId) {
    const current = await getSprintById(issue.sprintId);
    if (current?.status === "COMPLETED") {
      throw new Error("Issues in a completed sprint cannot be moved from the backlog.");
    }
  }
  const nextSprintId = input.sprintId;
  if (nextSprintId) {
    const target = await getSprintById(nextSprintId);
    if (!target || target.projectId !== project.id) {
      throw new Error("Sprint not found.");
    }
    if (!canAssignIssueToSprint(target.status)) {
      throw new Error("Issues can only be planned into a planned or active sprint.");
    }
  }
  if (issue.sprintId === nextSprintId) {
    return { actor, project, issue, descendantIds: [] as string[] };
  }
  if (issue.parentId) {
    throw new Error("This issue inherits its parent sprint. Move the parent issue instead.");
  }
  const descendantIds = await withProjectIssueLock(project.id, async (tx, locked) => {
    return syncIssueTreeSprint({
      tx,
      issueId: issue.id,
      sprintId: nextSprintId,
      locked,
    });
  });
  await recordActiveSprintScope({
    actorId: actor.id,
    issueId: issue.id,
    issueKey: issue.issueKey,
    fromSprintId: issue.sprintId,
    toSprintId: nextSprintId,
    storyPoints: issue.storyPoints,
    reason: input.reason,
  });
  await writeActivityLog({
    issueId: issue.id,
    actorId: actor.id,
    entityType: "issue",
    entityId: issue.id,
    action: "issue.sprint_changed",
    meta: {
      fromSprintId: issue.sprintId,
      toSprintId: nextSprintId,
      descendantCount: descendantIds.length,
    },
  });
  await writeAuditLog({
    actorId: actor.id,
    action: "issue.sprint_changed",
    entityType: "issue",
    entityId: issue.id,
    beforeData: { sprintId: issue.sprintId },
    afterData: { sprintId: nextSprintId, descendantCount: descendantIds.length },
  });
  return { actor, project, issue, descendantIds };
}

export async function moveIssueToSprintAction(
  issueId: string,
  sprintId: string | null,
  reason?: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = moveIssueSprintSchema.safeParse({
      issueId,
      sprintId: sprintId ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid issue move.");
    }
    const result = await moveIssueTreeToSprint({
      issueId: parsed.data.issueId,
      sprintId: parsed.data.sprintId ?? null,
      reason,
    });
    revalidateSprints(result.project.id);
    return ok({ id: result.issue.id });
  } catch (error) {
    if (error instanceof HierarchyError) {
      return fail(error.message);
    }
    return fail(error instanceof Error ? error.message : "Unable to move issue.");
  }
}

export async function bulkMoveIssuesAction(
  formData: FormData,
): Promise<ActionResult<{ moved: number }>> {
  try {
    const issueIds = formData.getAll("issueIds").map(String).filter(Boolean);
    const parsed = bulkMoveIssuesSchema.safeParse({
      projectId: formData.get("projectId"),
      issueIds,
      sprintId: formData.get("sprintId") ?? "",
      reason: formData.get("reason") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid bulk move.");
    }
    const { project } = await requireProjectSprintAccess(parsed.data.projectId, false);
    let moved = 0;
    for (const issueId of parsed.data.issueIds) {
      const issue = await getIssueById(issueId);
      if (!issue || issue.projectId !== project.id) {
        return fail("One or more selected issues are not in this project.");
      }
      if (issue.parentId) {
        continue;
      }
      await moveIssueTreeToSprint({
        issueId,
        sprintId: parsed.data.sprintId ?? null,
        reason: parsed.data.reason,
      });
      moved += 1;
    }
    revalidateSprints(project.id);
    return ok({ moved });
  } catch (error) {
    if (error instanceof HierarchyError) {
      return fail(error.message);
    }
    return fail(error instanceof Error ? error.message : "Unable to move selected issues.");
  }
}

export async function getSprintStartPreviewAction(sprintId: string): Promise<
  ActionResult<{
    sprintName: string;
    goal: string | null;
    startDate: string | null;
    endDate: string | null;
    datesComplete: boolean;
    issueCount: number;
    unassignedCount: number;
    blockedCount: number;
    unestimatedCount: number;
    committedPoints: number;
    capacityPoints: number;
    aggregation: string;
    overCapacity: boolean;
  }>
> {
  try {
    const sprint = await getSprintById(sprintId);
    if (!sprint) {
      return fail("Sprint not found.");
    }
    const { project } = await requireProjectSprintAccess(sprint.projectId, true);
    const sprintIssues = await listSprintIssues(sprint.id);
    const committedPoints = aggregateStoryPoints(sprintIssues, project.capacityAggregation);
    return ok({
      sprintName: sprint.name,
      goal: sprint.goal,
      startDate: sprint.startDate,
      endDate: sprint.endDate,
      datesComplete: sprintDatesAreComplete(sprint.startDate, sprint.endDate),
      issueCount: sprintIssues.length,
      unassignedCount: sprintIssues.filter((issue) => !issue.assigneeId).length,
      blockedCount: sprintIssues.filter((issue) => issue.isBlocked).length,
      unestimatedCount: sprintIssues.filter((issue) => issue.storyPoints == null).length,
      committedPoints,
      capacityPoints: sprint.capacityPoints,
      aggregation: project.capacityAggregation,
      overCapacity: committedPoints > sprint.capacityPoints,
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to preview sprint start.");
  }
}

export async function startSprintAction(
  sprintId: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const sprint = await getSprintById(sprintId);
    if (!sprint) {
      return fail("Sprint not found.");
    }
    const { actor, project } = await requireProjectSprintAccess(sprint.projectId, true);
    const active = await getActiveSprint(project.id);
    if (!canStartSprint(sprint.status, Boolean(active))) {
      return fail(
        active
          ? "Complete the active sprint before starting another."
          : "Only a planned sprint can be started.",
      );
    }
    if (!sprintDatesAreComplete(sprint.startDate, sprint.endDate)) {
      return fail("Set valid start and end dates before starting this sprint.");
    }
    const timezone = await getOrganizationTimezone();
    const today = getLocalWorkDate(new Date(), timezone);
    const sprintIssues = await listSprintIssues(sprint.id);
    const committedPoints = aggregateStoryPoints(sprintIssues, project.capacityAggregation);

    await db.transaction(async (tx) => {
      const [locked] = await tx
        .select()
        .from(sprints)
        .where(eq(sprints.id, sprint.id))
        .limit(1);
      if (!locked || locked.status !== "PLANNED") {
        throw new Error("Only a planned sprint can be started.");
      }
      if (!sprintDatesAreComplete(locked.startDate, locked.endDate)) {
        throw new Error("Set valid start and end dates before starting this sprint.");
      }
      const [existingActive] = await tx
        .select({ id: sprints.id })
        .from(sprints)
        .where(and(eq(sprints.projectId, project.id), eq(sprints.status, "ACTIVE")))
        .limit(1);
      if (existingActive) {
        throw new Error("Complete the active sprint before starting another.");
      }
      await tx
        .update(sprints)
        .set({
          status: "ACTIVE",
          committedPoints,
          startedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(sprints.id, sprint.id));
    });

    await writeCommitmentSnapshot(
      sprint.id,
      sprintIssues.map((issue) => ({
        id: issue.id,
        issueKey: issue.issueKey,
        title: issue.title,
        storyPoints: issue.storyPoints,
        statusCategory: issue.statusCategory,
        assigneeId: issue.assigneeId ?? null,
        parentId: issue.parentId ?? null,
      })),
    );
    await writeDailySprintSnapshot({
      sprintId: sprint.id,
      snapshotDate: today,
      aggregation: project.capacityAggregation,
    });

    await writeActivityLog({
      actorId: actor.id,
      entityType: "sprint",
      entityId: sprint.id,
      action: "sprint.started",
      meta: { committedPoints, aggregation: project.capacityAggregation },
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "sprint.started",
      entityType: "sprint",
      entityId: sprint.id,
      afterData: { committedPoints, aggregation: project.capacityAggregation },
    });
    await notifySprintEvent({
      actorId: actor.id,
      projectId: project.id,
      sprintId: sprint.id,
      sprintName: sprint.name,
      type: "sprint.started",
    });
    const { dispatchProjectWorkflow } = await import("@/services/automation/engine");
    await dispatchProjectWorkflow({
      trigger: "sprint.started",
      projectId: project.id,
      entityType: "sprint",
      entityId: sprint.id,
      actorUserId: actor.id,
      payload: { sprintName: sprint.name },
    });
    revalidateSprints(project.id);
    return ok({ id: sprint.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to start sprint.");
  }
}

export async function completeSprintAction(
  formData: FormData,
): Promise<ActionResult<{ id: string; moved: number }>> {
  try {
    const parsed = completeSprintSchema.safeParse({
      sprintId: formData.get("sprintId"),
      destination: formData.get("destination"),
      destinationSprintId: formData.get("destinationSprintId") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid sprint completion.");
    }
    const sprint = await getSprintById(parsed.data.sprintId);
    if (!sprint) {
      return fail("Sprint not found.");
    }
    const { actor, project } = await requireProjectSprintAccess(sprint.projectId, true);
    if (!canCompleteSprint(sprint.status)) {
      return fail("Only the active sprint can be completed.");
    }
    const nextPlanned = await getNextPlannedSprint(project.id, sprint.id);
    const selectedSprintId = parsed.data.destinationSprintId ?? null;
    if (parsed.data.destination === "sprint") {
      if (!selectedSprintId) {
        return fail("Choose a destination sprint for unfinished issues.");
      }
      const destinationSprint = await getSprintById(selectedSprintId);
      if (
        !destinationSprint ||
        destinationSprint.projectId !== project.id ||
        destinationSprint.id === sprint.id ||
        !canAssignIssueToSprint(destinationSprint.status)
      ) {
        return fail("Choose a planned or active sprint in this project.");
      }
    }
    const destinationSprintId = resolveUnfinishedDestination(
      parsed.data.destination,
      nextPlanned?.id ?? null,
      selectedSprintId,
    );

    const moved = await db.transaction(async (tx) => {
      const [locked] = await tx
        .select()
        .from(sprints)
        .where(eq(sprints.id, sprint.id))
        .limit(1);
      if (!locked || locked.status !== "ACTIVE") {
        throw new Error("Only the active sprint can be completed.");
      }

      const sprintIssues = await tx
        .select({
          id: issues.id,
          parentId: issues.parentId,
          issueKey: issues.issueKey,
          title: issues.title,
          storyPoints: issues.storyPoints,
          statusCategory: workflowStatuses.category,
        })
        .from(issues)
        .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
        .where(eq(issues.sprintId, sprint.id));

      const { completed, unfinished } = splitSprintIssues(sprintIssues);
      if (sprintIssues.length > 0) {
        await tx.insert(sprintIssueHistory).values(
          sprintIssues.map((issue) => ({
            sprintId: sprint.id,
            issueId: issue.id,
            issueKey: issue.issueKey,
            title: issue.title,
            storyPoints: issue.storyPoints,
            statusCategory: issue.statusCategory,
            wasCompleted: issue.statusCategory === "DONE",
          })),
        );
      }

      const childrenByParent = buildChildrenByParent(sprintIssues);
      const movingIds = new Set(unfinished.map((issue) => issue.id));
      for (const issue of unfinished) {
        for (const descendantId of collectDescendantIds(issue.id, childrenByParent)) {
          movingIds.add(descendantId);
        }
      }

      if (movingIds.size > 0) {
        await tx
          .update(issues)
          .set({ sprintId: destinationSprintId, updatedAt: new Date() })
          .where(inArray(issues.id, [...movingIds]));
      }

      await tx
        .update(sprints)
        .set({
          status: "COMPLETED",
          committedPoints:
            locked.committedPoints ??
            aggregateStoryPoints(sprintIssues, project.capacityAggregation),
          completedPoints: aggregateStoryPoints(completed, project.capacityAggregation),
          completedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(sprints.id, sprint.id));

      return movingIds.size;
    });

    const timezone = await getOrganizationTimezone();
    await writeDailySprintSnapshot({
      sprintId: sprint.id,
      snapshotDate: getLocalWorkDate(new Date(), timezone),
      aggregation: project.capacityAggregation,
    });

    await writeActivityLog({
      actorId: actor.id,
      entityType: "sprint",
      entityId: sprint.id,
      action: "sprint.completed",
      meta: { destination: parsed.data.destination, moved },
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "sprint.completed",
      entityType: "sprint",
      entityId: sprint.id,
      afterData: { destination: parsed.data.destination, moved },
    });
    await notifySprintEvent({
      actorId: actor.id,
      projectId: project.id,
      sprintId: sprint.id,
      sprintName: sprint.name,
      type: "sprint.completed",
    });
    const { dispatchProjectWorkflow } = await import("@/services/automation/engine");
    await dispatchProjectWorkflow({
      trigger: "sprint.completed",
      projectId: project.id,
      entityType: "sprint",
      entityId: sprint.id,
      actorUserId: actor.id,
      payload: { sprintName: sprint.name },
    });
    revalidateSprints(project.id);
    return ok({ id: sprint.id, moved });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to complete sprint.");
  }
}

export async function upsertBoardWipLimitAction(
  formData: FormData,
): Promise<ActionResult<{ statusId: string }>> {
  try {
    const parsed = boardWipLimitSchema.safeParse({
      projectId: formData.get("projectId"),
      statusId: formData.get("statusId"),
      wipLimit: formData.get("wipLimit"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid WIP limit.");
    }
    const actor = await requireAuth();
    const project = await getProjectById(parsed.data.projectId);
    if (!project || project.archivedAt) {
      return fail("Project not found.");
    }
    const membership = await getProjectMembership(project.id, actor.id);
    if (!canManageProject(actor, membership?.role ?? null) && !canManageSprints(actor, membership?.role ?? null)) {
      return fail("You do not have permission to configure this board.");
    }
    await db
      .insert(boardWipLimits)
      .values({
        projectId: project.id,
        statusId: parsed.data.statusId,
        wipLimit: parsed.data.wipLimit,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [boardWipLimits.projectId, boardWipLimits.statusId],
        set: {
          wipLimit: parsed.data.wipLimit,
          updatedAt: new Date(),
        },
      });
    revalidateSprints(project.id);
    return ok({ statusId: parsed.data.statusId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to save WIP limit.");
  }
}
