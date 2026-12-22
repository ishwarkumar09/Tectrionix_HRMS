"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { issues, sprintIssueHistory, sprints, workflowStatuses } from "@/db/schema";
import { getIssueById, getProjectById, getProjectMembership, writeActivityLog } from "@/db/queries/projects";
import {
  getActiveSprint,
  getNextPlannedSprint,
  getSprintById,
  listSprintIssues,
} from "@/db/queries/sprints";
import { fail, ok, type ActionResult } from "@/lib/action-result";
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
import { canManageSprints, canMoveSprintIssues } from "@/lib/project-access";
import {
  canAssignIssueToSprint,
  canCompleteSprint,
  canEditSprint,
  canStartSprint,
  resolveUnfinishedDestination,
  splitSprintIssues,
  sumStoryPoints,
} from "@/lib/sprint-planning";
import { notifySprintEvent } from "@/services/notifications/events";
import {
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
  revalidatePath(`/projects/${projectId}/standup`);
  revalidatePath("/my-work");
  revalidatePath("/");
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

export async function createSprintAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = sprintWriteSchema.safeParse({
      projectId: formData.get("projectId"),
      name: formData.get("name"),
      goal: formData.get("goal") ?? "",
      startDate: formData.get("startDate") ?? "",
      endDate: formData.get("endDate") ?? "",
      capacityPoints: formData.get("capacityPoints") ?? "40",
    });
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
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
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
      sprintId: formData.get("sprintId"),
      projectId: formData.get("projectId"),
      name: formData.get("name"),
      goal: formData.get("goal") ?? "",
      startDate: formData.get("startDate") ?? "",
      endDate: formData.get("endDate") ?? "",
      capacityPoints: formData.get("capacityPoints") ?? "40",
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
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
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

export async function moveIssueToSprintAction(
  issueId: string,
  sprintId: string | null,
): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = moveIssueSprintSchema.safeParse({
      issueId,
      sprintId: sprintId ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid issue move.");
    }
    const issue = await getIssueById(parsed.data.issueId);
    if (!issue) {
      return fail("Issue not found.");
    }
    const { actor, project } = await requireProjectSprintAccess(issue.projectId, false);
    if (issue.sprintId) {
      const current = await getSprintById(issue.sprintId);
      if (current?.status === "COMPLETED") {
        return fail("Issues in a completed sprint cannot be moved from the backlog.");
      }
    }
    const nextSprintId = parsed.data.sprintId ?? null;
    if (nextSprintId) {
      const target = await getSprintById(nextSprintId);
      if (!target || target.projectId !== project.id) {
        return fail("Sprint not found.");
      }
      if (!canAssignIssueToSprint(target.status)) {
        return fail("Issues can only be planned into a planned or active sprint.");
      }
    }
    if (issue.sprintId === nextSprintId) {
      return ok({ id: issue.id });
    }
    if (issue.parentId) {
      return fail("This issue inherits its parent sprint. Move the parent issue instead.");
    }
    const descendantIds = await withProjectIssueLock(project.id, async (tx, locked) => {
      return syncIssueTreeSprint({
        tx,
        issueId: issue.id,
        sprintId: nextSprintId,
        locked,
      });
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
    revalidateSprints(project.id);
    return ok({ id: issue.id });
  } catch (error) {
    if (error instanceof HierarchyError) {
      return fail(error.message);
    }
    return fail(error instanceof Error ? error.message : "Unable to move issue.");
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
    const timezone = await getOrganizationTimezone();
    const today = getLocalWorkDate(new Date(), timezone);
    const sprintIssues = await listSprintIssues(sprint.id);
    const committedPoints = sumStoryPoints(sprintIssues);

    await db.transaction(async (tx) => {
      const [locked] = await tx
        .select()
        .from(sprints)
        .where(eq(sprints.id, sprint.id))
        .limit(1);
      if (!locked || locked.status !== "PLANNED") {
        throw new Error("Only a planned sprint can be started.");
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
          startDate: locked.startDate ?? today,
          committedPoints,
          updatedAt: new Date(),
        })
        .where(eq(sprints.id, sprint.id));
    });

    await writeActivityLog({
      actorId: actor.id,
      entityType: "sprint",
      entityId: sprint.id,
      action: "sprint.started",
      meta: { committedPoints },
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "sprint.started",
      entityType: "sprint",
      entityId: sprint.id,
      afterData: { committedPoints },
    });
    await notifySprintEvent({
      actorId: actor.id,
      projectId: project.id,
      sprintId: sprint.id,
      sprintName: sprint.name,
      type: "sprint.started",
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
    const destinationSprintId = resolveUnfinishedDestination(
      parsed.data.destination,
      nextPlanned?.id ?? null,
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
          committedPoints: locked.committedPoints ?? sumStoryPoints(sprintIssues),
          completedPoints: sumStoryPoints(completed),
          completedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(sprints.id, sprint.id));

      return movingIds.size;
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
    revalidateSprints(project.id);
    return ok({ id: sprint.id, moved });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to complete sprint.");
  }
}
