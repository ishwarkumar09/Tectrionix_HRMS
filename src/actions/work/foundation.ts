"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  issueCollaborators,
  issueComponents,
  issueLabels,
  issueLinks,
  issueWatchers,
  projectComponents,
  projectLabels,
  workflowTransitions,
  workItemTypes,
} from "@/db/schema";
import {
  getIssueById,
  getProjectMembership,
  getWorkflowStatusById,
  writeActivityLog,
} from "@/db/queries/projects";
import { getIssueByKey, listSchedulingLinksForIssues, listWorkflowTransitions } from "@/db/queries/work";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { isSelfIssueLink, wouldCreateBlockingCycle } from "@/lib/issue-links";
import { requireAuth } from "@/lib/permissions";
import {
  canManageComponents,
  canManageIssueLinks,
  canManageLabels,
  canManageWorkflow,
  canUpdateIssue,
  canViewProject,
  canWatchIssue,
} from "@/lib/project-access";
import { isWorkflowTransitionAllowed } from "@/lib/workflow-transitions";
import {
  issueCollaboratorSchema,
  issueComponentSchema,
  issueLabelSchema,
  issueLinkSchemaNamed,
  issueWatchSchema,
  projectComponentSchema,
  projectLabelSchema,
  workItemTypeSchema,
  workflowTransitionSchema,
} from "@/lib/validators/projects";

function revalidateWork(projectId: string) {
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/board`);
  revalidatePath(`/projects/${projectId}/backlog`);
}

async function loadIssueAccess(issueId: string) {
  const actor = await requireAuth();
  const issue = await getIssueById(issueId);
  if (!issue) {
    throw new Error("Issue not found.");
  }
  const membership = await getProjectMembership(issue.projectId, actor.id);
  return { actor, issue, role: membership?.role ?? null };
}

export async function assertIssueWorkflowTransition(
  projectId: string,
  fromStatusId: string,
  toStatusId: string,
) {
  const transitions = await listWorkflowTransitions(projectId);
  if (
    !isWorkflowTransitionAllowed({
      fromStatusId,
      toStatusId,
      transitions,
    })
  ) {
    throw new Error("That status change is not allowed by this project's workflow.");
  }
}

export async function createProjectLabelAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = projectLabelSchema.safeParse({
      projectId: formData.get("projectId"),
      name: formData.get("name"),
      description: formData.get("description") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid label.");
    }
    const membership = await getProjectMembership(parsed.data.projectId, actor.id);
    if (!canManageLabels(actor, membership?.role ?? null)) {
      return fail("You do not have permission to manage labels.");
    }
    const [created] = await db
      .insert(projectLabels)
      .values(parsed.data)
      .returning({ id: projectLabels.id });
    revalidateWork(parsed.data.projectId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create label.");
  }
}

export async function toggleIssueLabelAction(
  formData: FormData,
): Promise<ActionResult<{ attached: boolean }>> {
  try {
    const parsed = issueLabelSchema.safeParse({
      issueId: formData.get("issueId"),
      labelId: formData.get("labelId"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid label.");
    }
    const { actor, issue, role } = await loadIssueAccess(parsed.data.issueId);
    if (!canUpdateIssue(actor, role, issue)) {
      return fail("You do not have permission to update this issue.");
    }
    const [label] = await db
      .select()
      .from(projectLabels)
      .where(eq(projectLabels.id, parsed.data.labelId))
      .limit(1);
    if (!label || label.projectId !== issue.projectId) {
      return fail("Choose a label from this project.");
    }
    const [existing] = await db
      .select()
      .from(issueLabels)
      .where(
        and(
          eq(issueLabels.issueId, issue.id),
          eq(issueLabels.labelId, parsed.data.labelId),
        ),
      )
      .limit(1);
    if (existing) {
      await db
        .delete(issueLabels)
        .where(
          and(
            eq(issueLabels.issueId, issue.id),
            eq(issueLabels.labelId, parsed.data.labelId),
          ),
        );
      revalidateWork(issue.projectId);
      return ok({ attached: false });
    }
    await db.insert(issueLabels).values({
      issueId: issue.id,
      labelId: parsed.data.labelId,
    });
    await writeActivityLog({
      issueId: issue.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: issue.id,
      action: "issue.label_added",
      meta: { labelId: parsed.data.labelId, name: label.name },
    });
    revalidateWork(issue.projectId);
    return ok({ attached: true });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update labels.");
  }
}

export async function createProjectComponentAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = projectComponentSchema.safeParse({
      projectId: formData.get("projectId"),
      name: formData.get("name"),
      description: formData.get("description") ?? "",
      ownerId: formData.get("ownerId") ?? "",
      defaultAssigneeId: formData.get("defaultAssigneeId") ?? "",
      leadId: formData.get("leadId") ?? "",
      status: formData.get("status") || "ACTIVE",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid component.");
    }
    const membership = await getProjectMembership(parsed.data.projectId, actor.id);
    if (!canManageComponents(actor, membership?.role ?? null)) {
      return fail("You do not have permission to manage components.");
    }
    const [created] = await db
      .insert(projectComponents)
      .values({
        projectId: parsed.data.projectId,
        name: parsed.data.name,
        description: parsed.data.description,
        ownerId: parsed.data.ownerId ?? null,
        defaultAssigneeId: parsed.data.defaultAssigneeId ?? null,
        leadId: parsed.data.leadId ?? null,
        status: parsed.data.status,
      })
      .returning({ id: projectComponents.id });
    revalidateWork(parsed.data.projectId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create component.");
  }
}

export async function toggleIssueComponentAction(
  formData: FormData,
): Promise<ActionResult<{ attached: boolean }>> {
  try {
    const parsed = issueComponentSchema.safeParse({
      issueId: formData.get("issueId"),
      componentId: formData.get("componentId"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid component.");
    }
    const { actor, issue, role } = await loadIssueAccess(parsed.data.issueId);
    if (!canUpdateIssue(actor, role, issue)) {
      return fail("You do not have permission to update this issue.");
    }
    const [component] = await db
      .select()
      .from(projectComponents)
      .where(eq(projectComponents.id, parsed.data.componentId))
      .limit(1);
    if (!component || component.projectId !== issue.projectId) {
      return fail("Choose a component from this project.");
    }
    const [existing] = await db
      .select()
      .from(issueComponents)
      .where(
        and(
          eq(issueComponents.issueId, issue.id),
          eq(issueComponents.componentId, parsed.data.componentId),
        ),
      )
      .limit(1);
    if (existing) {
      await db
        .delete(issueComponents)
        .where(
          and(
            eq(issueComponents.issueId, issue.id),
            eq(issueComponents.componentId, parsed.data.componentId),
          ),
        );
      revalidateWork(issue.projectId);
      return ok({ attached: false });
    }
    await db.insert(issueComponents).values({
      issueId: issue.id,
      componentId: parsed.data.componentId,
    });
    revalidateWork(issue.projectId);
    return ok({ attached: true });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update components.");
  }
}

export async function createIssueLinkAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const parsed = issueLinkSchemaNamed.safeParse({
      sourceIssueId: formData.get("sourceIssueId"),
      targetIssueId: formData.get("targetIssueId"),
      targetIssueKey: formData.get("targetIssueKey"),
      linkType: formData.get("linkType"),
      dependencyKind: formData.get("dependencyKind") || "FINISH_TO_START",
      blockerReason: formData.get("blockerReason"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid issue link.");
    }
    const { actor, issue, role } = await loadIssueAccess(parsed.data.sourceIssueId);
    if (!canManageIssueLinks(actor, role, issue)) {
      return fail("You do not have permission to link this issue.");
    }
    const target = parsed.data.targetIssueId
      ? await getIssueById(parsed.data.targetIssueId)
      : await getIssueByKey(parsed.data.targetIssueKey.toUpperCase());
    if (!target) {
      return fail("Linked issue not found.");
    }
    if (isSelfIssueLink(parsed.data.sourceIssueId, target.id)) {
      return fail("An issue cannot be linked to itself.");
    }
    const targetMembership = await getProjectMembership(target.projectId, actor.id);
    if (!canViewProject(actor, targetMembership?.role ?? null)) {
      return fail("You cannot link to an issue in a project you cannot view.");
    }
    if (["BLOCKS", "DEPENDS_ON", "REQUIRED_BY", "IS_BLOCKED_BY"].includes(parsed.data.linkType)) {
      const edges = await listSchedulingLinksForIssues([issue.id, target.id]);
      const normalized = edges.map((edge) => {
        if (edge.linkType === "IS_BLOCKED_BY" || edge.linkType === "DEPENDS_ON") {
          return { sourceIssueId: edge.targetIssueId, targetIssueId: edge.sourceIssueId };
        }
        return { sourceIssueId: edge.sourceIssueId, targetIssueId: edge.targetIssueId };
      });
      const proposed =
        parsed.data.linkType === "IS_BLOCKED_BY" || parsed.data.linkType === "DEPENDS_ON"
          ? { sourceIssueId: target.id, targetIssueId: issue.id }
          : { sourceIssueId: issue.id, targetIssueId: target.id };
      if (
        wouldCreateBlockingCycle({
          sourceIssueId: proposed.sourceIssueId,
          targetIssueId: proposed.targetIssueId,
          blockingEdges: normalized,
        })
      ) {
        return fail("That dependency would create a cycle.");
      }
    }
    const [created] = await db
      .insert(issueLinks)
      .values({
        projectId: issue.projectId,
        sourceIssueId: parsed.data.sourceIssueId,
        targetIssueId: target.id,
        linkType: parsed.data.linkType,
        dependencyKind: parsed.data.dependencyKind,
        blockerReason: parsed.data.blockerReason,
        createdBy: actor.id,
      })
      .returning({ id: issueLinks.id });
    await writeActivityLog({
      issueId: issue.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: issue.id,
      action: "issue.dependency_created",
      meta: parsed.data,
    });
    revalidateWork(issue.projectId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create issue link.");
  }
}

export async function deleteIssueLinkAction(
  linkId: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const [link] = await db.select().from(issueLinks).where(eq(issueLinks.id, linkId)).limit(1);
    if (!link) {
      return fail("Issue link not found.");
    }
    const issue = await getIssueById(link.sourceIssueId);
    if (!issue) {
      return fail("Issue not found.");
    }
    const membership = await getProjectMembership(issue.projectId, actor.id);
    if (!canManageIssueLinks(actor, membership?.role ?? null, issue)) {
      return fail("You do not have permission to remove this link.");
    }
    await db.delete(issueLinks).where(eq(issueLinks.id, linkId));
    revalidateWork(issue.projectId);
    return ok({ id: linkId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to remove issue link.");
  }
}

export async function toggleIssueWatchAction(
  issueId: string,
): Promise<ActionResult<{ watching: boolean }>> {
  try {
    const parsed = issueWatchSchema.safeParse({ issueId });
    if (!parsed.success) {
      return fail("Invalid issue.");
    }
    const { actor, issue, role } = await loadIssueAccess(parsed.data.issueId);
    if (!canWatchIssue(actor, role)) {
      return fail("You do not have permission to watch this issue.");
    }
    const [existing] = await db
      .select()
      .from(issueWatchers)
      .where(and(eq(issueWatchers.issueId, issue.id), eq(issueWatchers.userId, actor.id)))
      .limit(1);
    if (existing) {
      await db
        .delete(issueWatchers)
        .where(and(eq(issueWatchers.issueId, issue.id), eq(issueWatchers.userId, actor.id)));
      revalidateWork(issue.projectId);
      return ok({ watching: false });
    }
    await db.insert(issueWatchers).values({ issueId: issue.id, userId: actor.id });
    revalidateWork(issue.projectId);
    return ok({ watching: true });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update watch status.");
  }
}

export async function addIssueCollaboratorAction(
  formData: FormData,
): Promise<ActionResult<{ userId: string }>> {
  try {
    const parsed = issueCollaboratorSchema.safeParse({
      issueId: formData.get("issueId"),
      userId: formData.get("userId"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid collaborator.");
    }
    const { actor, issue, role } = await loadIssueAccess(parsed.data.issueId);
    if (!canUpdateIssue(actor, role, issue)) {
      return fail("You do not have permission to update this issue.");
    }
    const membership = await getProjectMembership(issue.projectId, parsed.data.userId);
    if (!membership) {
      return fail("Collaborators must be project members.");
    }
    await db
      .insert(issueCollaborators)
      .values({ issueId: issue.id, userId: parsed.data.userId })
      .onConflictDoNothing();
    revalidateWork(issue.projectId);
    return ok({ userId: parsed.data.userId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to add collaborator.");
  }
}

export async function createWorkflowTransitionAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = workflowTransitionSchema.safeParse({
      projectId: formData.get("projectId"),
      fromStatusId: formData.get("fromStatusId"),
      toStatusId: formData.get("toStatusId"),
      name: formData.get("name") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid transition.");
    }
    const membership = await getProjectMembership(parsed.data.projectId, actor.id);
    if (!canManageWorkflow(actor, membership?.role ?? null)) {
      return fail("You do not have permission to manage workflow transitions.");
    }
    if (parsed.data.fromStatusId === parsed.data.toStatusId) {
      return fail("A transition must change status.");
    }
    const fromStatus = await getWorkflowStatusById(parsed.data.fromStatusId);
    const toStatus = await getWorkflowStatusById(parsed.data.toStatusId);
    if (
      !fromStatus ||
      !toStatus ||
      fromStatus.projectId !== parsed.data.projectId ||
      toStatus.projectId !== parsed.data.projectId
    ) {
      return fail("Choose statuses from this project.");
    }
    const [created] = await db
      .insert(workflowTransitions)
      .values({
        projectId: parsed.data.projectId,
        fromStatusId: parsed.data.fromStatusId,
        toStatusId: parsed.data.toStatusId,
        name: parsed.data.name,
      })
      .returning({ id: workflowTransitions.id });
    revalidateWork(parsed.data.projectId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create transition.");
  }
}

export async function deleteWorkflowTransitionAction(
  transitionId: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const [transition] = await db
      .select()
      .from(workflowTransitions)
      .where(eq(workflowTransitions.id, transitionId))
      .limit(1);
    if (!transition) {
      return fail("Transition not found.");
    }
    const membership = await getProjectMembership(transition.projectId, actor.id);
    if (!canManageWorkflow(actor, membership?.role ?? null)) {
      return fail("You do not have permission to manage workflow transitions.");
    }
    await db.delete(workflowTransitions).where(eq(workflowTransitions.id, transitionId));
    revalidateWork(transition.projectId);
    return ok({ id: transitionId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to delete transition.");
  }
}

export async function createWorkItemTypeAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    if (!actor.roles.includes("SUPER_ADMIN") && !actor.roles.includes("ADMIN")) {
      return fail("Only administrators can configure work item types.");
    }
    const parsed = workItemTypeSchema.safeParse({
      key: formData.get("key"),
      name: formData.get("name"),
      description: formData.get("description") ?? "",
      category: formData.get("category") || "STANDARD",
      defaultPriority: formData.get("defaultPriority") || "MEDIUM",
      estimationMethod: formData.get("estimationMethod") || "STORY_POINTS",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid work item type.");
    }
    const [created] = await db
      .insert(workItemTypes)
      .values(parsed.data)
      .returning({ id: workItemTypes.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "work_item_type.created",
      entityType: "work_item_type",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidatePath("/projects");
    revalidatePath("/settings");
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create work item type.");
  }
}

