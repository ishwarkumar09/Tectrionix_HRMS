"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { projectMembers, projects, workflowStatuses } from "@/db/schema";
import {
  getProjectById,
  getProjectMembership,
  writeActivityLog,
} from "@/db/queries/projects";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { requireAuth } from "@/lib/permissions";
import {
  canCreateProject,
  canManageProject,
} from "@/lib/project-access";
import { DEFAULT_WORKFLOW_STATUSES } from "@/lib/project-constants";
import {
  projectMemberSchema,
  projectWriteSchema,
  workflowStatusSchema,
} from "@/lib/validators/projects";

function revalidateProjects(projectId?: string) {
  revalidatePath("/projects");
  revalidatePath("/my-work");
  revalidatePath("/");
  if (projectId) {
    revalidatePath(`/projects/${projectId}`);
  }
}

export async function createProjectAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    if (!canCreateProject(actor)) {
      return fail("You do not have permission to create projects.");
    }
    const parsed = projectWriteSchema.safeParse({
      name: formData.get("name"),
      key: formData.get("key"),
      description: formData.get("description") ?? "",
      leadId: formData.get("leadId") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid project.");
    }

    const leadId = parsed.data.leadId ?? actor.id;
    const created = await db.transaction(async (tx) => {
      const [project] = await tx
        .insert(projects)
        .values({
          name: parsed.data.name,
          key: parsed.data.key,
          description: parsed.data.description,
          leadId,
        })
        .returning({ id: projects.id });

      const memberIds = new Set([actor.id, leadId]);
      await tx.insert(projectMembers).values(
        [...memberIds].map((userId) => ({
          projectId: project.id,
          userId,
          role: "LEAD",
        })),
      );
      await tx.insert(workflowStatuses).values(
        DEFAULT_WORKFLOW_STATUSES.map((status) => ({
          projectId: project.id,
          ...status,
        })),
      );
      return project;
    });

    await writeActivityLog({
      actorId: actor.id,
      entityType: "project",
      entityId: created.id,
      action: "project.created",
      meta: parsed.data,
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "project.created",
      entityType: "project",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateProjects(created.id);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create project.");
  }
}

export async function updateProjectAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const projectId = String(formData.get("projectId") ?? "");
    const project = await getProjectById(projectId);
    if (!project) {
      return fail("Project not found.");
    }
    const membership = await getProjectMembership(project.id, actor.id);
    if (!canManageProject(actor, membership?.role ?? null)) {
      return fail("You do not have permission to update this project.");
    }
    const parsed = projectWriteSchema.safeParse({
      name: formData.get("name"),
      key: formData.get("key"),
      description: formData.get("description") ?? "",
      leadId: formData.get("leadId") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid project.");
    }

    await db
      .update(projects)
      .set({
        name: parsed.data.name,
        key: parsed.data.key,
        description: parsed.data.description,
        leadId: parsed.data.leadId ?? project.leadId,
        updatedAt: new Date(),
      })
      .where(eq(projects.id, project.id));

    await writeAuditLog({
      actorId: actor.id,
      action: "project.updated",
      entityType: "project",
      entityId: project.id,
      beforeData: { name: project.name, key: project.key },
      afterData: parsed.data,
    });
    revalidateProjects(project.id);
    return ok({ id: project.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update project.");
  }
}

export async function archiveProjectAction(
  projectId: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const project = await getProjectById(projectId);
    if (!project) {
      return fail("Project not found.");
    }
    const membership = await getProjectMembership(project.id, actor.id);
    if (!canManageProject(actor, membership?.role ?? null)) {
      return fail("You do not have permission to archive this project.");
    }
    await db
      .update(projects)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(projects.id, project.id));
    await writeAuditLog({
      actorId: actor.id,
      action: "project.archived",
      entityType: "project",
      entityId: project.id,
    });
    revalidateProjects(project.id);
    return ok({ id: project.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to archive project.");
  }
}

export async function upsertProjectMemberAction(
  formData: FormData,
): Promise<ActionResult<{ userId: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = projectMemberSchema.safeParse({
      projectId: formData.get("projectId"),
      userId: formData.get("userId"),
      role: formData.get("role"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid member.");
    }
    const membership = await getProjectMembership(parsed.data.projectId, actor.id);
    if (!canManageProject(actor, membership?.role ?? null)) {
      return fail("You do not have permission to manage project members.");
    }

    await db
      .insert(projectMembers)
      .values(parsed.data)
      .onConflictDoUpdate({
        target: [projectMembers.projectId, projectMembers.userId],
        set: { role: parsed.data.role },
      });

    await writeActivityLog({
      actorId: actor.id,
      entityType: "project",
      entityId: parsed.data.projectId,
      action: "project.member_upserted",
      meta: parsed.data,
    });
    revalidateProjects(parsed.data.projectId);
    return ok({ userId: parsed.data.userId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to save member.");
  }
}

export async function removeProjectMemberAction(
  projectId: string,
  userId: string,
): Promise<ActionResult<{ userId: string }>> {
  try {
    const actor = await requireAuth();
    const membership = await getProjectMembership(projectId, actor.id);
    if (!canManageProject(actor, membership?.role ?? null)) {
      return fail("You do not have permission to manage project members.");
    }
    await db
      .delete(projectMembers)
      .where(
        and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)),
      );
    revalidateProjects(projectId);
    return ok({ userId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to remove member.");
  }
}

export async function createWorkflowStatusAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = workflowStatusSchema.safeParse({
      projectId: formData.get("projectId"),
      name: formData.get("name"),
      category: formData.get("category"),
      color: formData.get("color") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid status.");
    }
    const membership = await getProjectMembership(parsed.data.projectId, actor.id);
    if (!canManageProject(actor, membership?.role ?? null)) {
      return fail("You do not have permission to manage workflow statuses.");
    }
    const existing = await db
      .select({ orderIndex: workflowStatuses.orderIndex })
      .from(workflowStatuses)
      .where(eq(workflowStatuses.projectId, parsed.data.projectId));
    const [created] = await db
      .insert(workflowStatuses)
      .values({
        projectId: parsed.data.projectId,
        name: parsed.data.name,
        category: parsed.data.category,
        color: parsed.data.color,
        orderIndex: existing.length,
      })
      .returning({ id: workflowStatuses.id });
    revalidateProjects(parsed.data.projectId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create status.");
  }
}
