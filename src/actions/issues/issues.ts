"use server";

import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { issueComments, issues, projects } from "@/db/schema";
import {
  getIssueById,
  getProjectById,
  getProjectMembership,
  getWorkflowStatusById,
  listProjectIssueParents,
  listWorkflowStatuses,
  writeActivityLog,
} from "@/db/queries/projects";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { wouldCreateIssueCycle } from "@/lib/issue-hierarchy";
import { requireAuth } from "@/lib/permissions";
import {
  canAssignIssue,
  canCommentOnIssue,
  canCreateIssue,
  canDeleteIssue,
  canUpdateIssue,
} from "@/lib/project-access";
import { formatIssueKey, nextIssueRank } from "@/lib/project-constants";
import {
  issueBlockerSchema,
  issueCommentSchema,
  issueUpdateSchema,
  issueWriteSchema,
} from "@/lib/validators/projects";

function revalidateIssue(projectId: string) {
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/my-work");
  revalidatePath("/");
}

async function assertParent(
  projectId: string,
  issueId: string | null,
  parentId: string | undefined,
) {
  if (!parentId) {
    return null;
  }
  const parent = await getIssueById(parentId);
  if (!parent || parent.projectId !== projectId) {
    throw new Error("Parent issue must belong to the same project.");
  }
  if (issueId) {
    const rows = await listProjectIssueParents(projectId);
    const parentById = new Map(rows.map((row) => [row.id, row.parentId]));
    if (wouldCreateIssueCycle(issueId, parentId, parentById)) {
      throw new Error("That parent would create a circular hierarchy.");
    }
  }
  return parent;
}

export async function createIssueAction(
  formData: FormData,
): Promise<ActionResult<{ id: string; issueKey: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = issueWriteSchema.safeParse({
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
      dueDate: formData.get("dueDate") ?? "",
    });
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
    await assertParent(project.id, null, parsed.data.parentId);

    const created = await db.transaction(async (tx) => {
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
          assigneeId: parsed.data.assigneeId ?? null,
          reporterId: actor.id,
          storyPoints: parsed.data.storyPoints,
          estimateMinutes: parsed.data.estimateMinutes,
          dueDate: parsed.data.dueDate,
          rankOrder: nextIssueRank(),
        })
        .returning({ id: issues.id, issueKey: issues.issueKey });
      return issue;
    });

    await writeActivityLog({
      issueId: created.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: created.id,
      action: "issue.created",
      meta: { issueKey: created.issueKey, title: parsed.data.title },
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "issue.created",
      entityType: "issue",
      entityId: created.id,
      afterData: { ...parsed.data, issueKey: created.issueKey },
    });
    revalidateIssue(project.id);
    return ok(created);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create issue.");
  }
}

export async function updateIssueAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = issueUpdateSchema.safeParse({
      issueId: formData.get("issueId"),
      projectId: formData.get("projectId"),
      title: formData.get("title"),
      description: formData.get("description") ?? "",
      type: formData.get("type"),
      priority: formData.get("priority") ?? "MEDIUM",
      statusId: formData.get("statusId"),
      parentId: formData.get("parentId") ?? "",
      assigneeId: formData.get("assigneeId") ?? "",
      storyPoints: formData.get("storyPoints") ?? "",
      estimateMinutes: formData.get("estimateMinutes") ?? "",
      dueDate: formData.get("dueDate") ?? "",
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
    await assertParent(issue.projectId, issue.id, parsed.data.parentId);

    await db
      .update(issues)
      .set({
        title: parsed.data.title,
        description: parsed.data.description,
        type: parsed.data.type,
        priority: parsed.data.priority,
        statusId: parsed.data.statusId,
        parentId: parsed.data.parentId ?? null,
        assigneeId: parsed.data.assigneeId ?? null,
        storyPoints: parsed.data.storyPoints,
        estimateMinutes: parsed.data.estimateMinutes,
        dueDate: parsed.data.dueDate,
        updatedAt: new Date(),
      })
      .where(eq(issues.id, issue.id));

    await writeActivityLog({
      issueId: issue.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: issue.id,
      action: "issue.updated",
      meta: { title: parsed.data.title, statusId: parsed.data.statusId },
    });
    revalidateIssue(issue.projectId);
    return ok({ id: issue.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update issue.");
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
    const children = await listProjectIssueParents(issue.projectId);
    if (children.some((row) => row.parentId === issue.id)) {
      return fail("Remove or reassign subtasks before deleting this issue.");
    }
    await db.delete(issues).where(eq(issues.id, issue.id));
    await writeAuditLog({
      actorId: actor.id,
      action: "issue.deleted",
      entityType: "issue",
      entityId: issue.id,
      beforeData: { issueKey: issue.issueKey, title: issue.title },
    });
    revalidateIssue(issue.projectId);
    return ok({ id: issue.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to delete issue.");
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
    const [created] = await db
      .insert(issueComments)
      .values({
        issueId: issue.id,
        authorId: actor.id,
        body: parsed.data.body,
      })
      .returning({ id: issueComments.id });
    await writeActivityLog({
      issueId: issue.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: issue.id,
      action: "issue.commented",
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
