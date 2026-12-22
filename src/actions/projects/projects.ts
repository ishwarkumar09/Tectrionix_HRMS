"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  projectFavorites,
  projectMemberHistory,
  projectMembers,
  projects,
  workflowStatuses,
  workflowTransitions,
} from "@/db/schema";
import {
  getProjectById,
  getProjectMembership,
  writeActivityLog,
} from "@/db/queries/projects";
import { getProjectTemplateById } from "@/db/queries/work";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { requireAuth } from "@/lib/permissions";
import {
  canChangeProjectLifecycle,
  canCreateProject,
  canManageProject,
  canManageProjectMembers,
  canViewProject,
} from "@/lib/project-access";
import {
  canTransitionProjectStatus,
  DEFAULT_WORKFLOW_STATUSES,
  type ProjectStatus,
} from "@/lib/project-constants";
import {
  projectLifecycleSchema,
  projectMemberSchema,
  projectWriteSchema,
  workflowStatusSchema,
} from "@/lib/validators/projects";

function projectFormValues(formData: FormData) {
  return {
    name: formData.get("name"),
    key: formData.get("key"),
    description: formData.get("description") ?? "",
    leadId: formData.get("leadId") ?? "",
    status: formData.get("status") || "ACTIVE",
    projectType: formData.get("projectType") || "SOFTWARE",
    category: formData.get("category") ?? "",
    visibility: formData.get("visibility") || "MEMBERS",
    methodology: formData.get("methodology") || "SCRUM",
    priority: formData.get("priority") || "MEDIUM",
    startDate: formData.get("startDate") ?? "",
    targetEndDate: formData.get("targetEndDate") ?? "",
    deadline: formData.get("deadline") ?? "",
    ownerId: formData.get("ownerId") ?? "",
    managerId: formData.get("managerId") ?? "",
    productOwnerId: formData.get("productOwnerId") ?? "",
    scrumMasterId: formData.get("scrumMasterId") ?? "",
    departmentId: formData.get("departmentId") ?? "",
    businessUnitId: formData.get("businessUnitId") ?? "",
    budget: formData.get("budget") ?? "",
    currency: formData.get("currency") || "INR",
    plannedEffortMinutes: formData.get("plannedEffortMinutes") ?? "",
    defaultSprintDays: formData.get("defaultSprintDays") ?? "14",
    estimationMethod: formData.get("estimationMethod") || "STORY_POINTS",
    capacityAggregation: formData.get("capacityAggregation") || "ALL_ISSUES",
    dailyHours: formData.get("dailyHours") ?? "8",
    templateId: formData.get("templateId") ?? "",
  };
}

async function seedOpenWorkflowTransitions(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  projectId: string,
  statusIds: string[],
) {
  const values = statusIds.flatMap((fromStatusId) =>
    statusIds
      .filter((toStatusId) => toStatusId !== fromStatusId)
      .map((toStatusId) => ({
        projectId,
        fromStatusId,
        toStatusId,
      })),
  );
  if (values.length > 0) {
    await tx.insert(workflowTransitions).values(values);
  }
}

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
    const parsed = projectWriteSchema.safeParse(projectFormValues(formData));
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid project.");
    }

    const template = parsed.data.templateId
      ? await getProjectTemplateById(parsed.data.templateId)
      : null;
    const leadId = parsed.data.leadId ?? actor.id;
    const created = await db.transaction(async (tx) => {
      const [project] = await tx
        .insert(projects)
        .values({
          name: parsed.data.name,
          key: parsed.data.key,
          description: parsed.data.description,
          leadId,
          status: parsed.data.status,
          projectType: template?.projectType ?? parsed.data.projectType,
          category: parsed.data.category,
          visibility: parsed.data.visibility,
          methodology: template?.methodology ?? parsed.data.methodology,
          priority: parsed.data.priority,
          startDate: parsed.data.startDate,
          targetEndDate: parsed.data.targetEndDate,
          deadline: parsed.data.deadline,
          ownerId: parsed.data.ownerId ?? actor.id,
          managerId: parsed.data.managerId ?? leadId,
          productOwnerId: parsed.data.productOwnerId ?? null,
          scrumMasterId: parsed.data.scrumMasterId ?? null,
          departmentId: parsed.data.departmentId ?? null,
          businessUnitId: parsed.data.businessUnitId ?? null,
          budget: parsed.data.budget,
          currency: parsed.data.currency,
          plannedEffortMinutes: parsed.data.plannedEffortMinutes,
          defaultSprintDays: template?.defaultSprintDays ?? parsed.data.defaultSprintDays,
          estimationMethod: template?.estimationMethod ?? parsed.data.estimationMethod,
          capacityAggregation: parsed.data.capacityAggregation,
          dailyHours: parsed.data.dailyHours,
          templateId: template?.id ?? null,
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
      await tx.insert(projectMemberHistory).values(
        [...memberIds].map((userId) => ({
          projectId: project.id,
          userId,
          role: "LEAD",
          action: "ADDED",
          actorId: actor.id,
        })),
      );
      const statuses = await tx
        .insert(workflowStatuses)
        .values(
          DEFAULT_WORKFLOW_STATUSES.map((status) => ({
            projectId: project.id,
            ...status,
          })),
        )
        .returning({ id: workflowStatuses.id });
      await seedOpenWorkflowTransitions(
        tx,
        project.id,
        statuses.map((status) => status.id),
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
    const { dispatchProjectWorkflow } = await import("@/services/automation/engine");
    await dispatchProjectWorkflow({
      trigger: "project.created",
      projectId: created.id,
      entityType: "project",
      entityId: created.id,
      actorUserId: actor.id,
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
    const parsed = projectWriteSchema.safeParse(projectFormValues(formData));
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid project.");
    }
    if (
      parsed.data.status !== project.status &&
      !canTransitionProjectStatus(project.status as ProjectStatus, parsed.data.status)
    ) {
      return fail("That project status change is not allowed.");
    }

    await db
      .update(projects)
      .set({
        name: parsed.data.name,
        key: parsed.data.key,
        description: parsed.data.description,
        leadId: parsed.data.leadId ?? project.leadId,
        status: parsed.data.status,
        projectType: parsed.data.projectType,
        category: parsed.data.category,
        visibility: parsed.data.visibility,
        methodology: parsed.data.methodology,
        priority: parsed.data.priority,
        startDate: parsed.data.startDate,
        targetEndDate: parsed.data.targetEndDate,
        deadline: parsed.data.deadline,
        ownerId: parsed.data.ownerId ?? project.ownerId,
        managerId: parsed.data.managerId ?? project.managerId,
        productOwnerId: parsed.data.productOwnerId ?? null,
        scrumMasterId: parsed.data.scrumMasterId ?? null,
        departmentId: parsed.data.departmentId ?? null,
        businessUnitId: parsed.data.businessUnitId ?? null,
        budget: parsed.data.budget,
        currency: parsed.data.currency,
        plannedEffortMinutes: parsed.data.plannedEffortMinutes,
        defaultSprintDays: parsed.data.defaultSprintDays,
        estimationMethod: parsed.data.estimationMethod,
        capacityAggregation: parsed.data.capacityAggregation,
        dailyHours: parsed.data.dailyHours,
        archivedAt:
          parsed.data.status === "ARCHIVED" ? project.archivedAt ?? new Date() : null,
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
      .set({
        archivedAt: new Date(),
        status: "ARCHIVED",
        updatedAt: new Date(),
      })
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
    if (!canManageProjectMembers(actor, membership?.role ?? null)) {
      return fail("You do not have permission to manage project members.");
    }

    await db
      .insert(projectMembers)
      .values(parsed.data)
      .onConflictDoUpdate({
        target: [projectMembers.projectId, projectMembers.userId],
        set: { role: parsed.data.role },
      });
    await db.insert(projectMemberHistory).values({
      projectId: parsed.data.projectId,
      userId: parsed.data.userId,
      role: parsed.data.role,
      action: "UPSERTED",
      actorId: actor.id,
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
    if (!canManageProjectMembers(actor, membership?.role ?? null)) {
      return fail("You do not have permission to manage project members.");
    }
    const existing = await getProjectMembership(projectId, userId);
    await db
      .delete(projectMembers)
      .where(
        and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)),
      );
    if (existing) {
      await db.insert(projectMemberHistory).values({
        projectId,
        userId,
        role: existing.role,
        action: "REMOVED",
        actorId: actor.id,
      });
    }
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
      .select({ id: workflowStatuses.id, orderIndex: workflowStatuses.orderIndex })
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
    const transitionValues = existing.flatMap((status) => [
      {
        projectId: parsed.data.projectId,
        fromStatusId: status.id,
        toStatusId: created.id,
      },
      {
        projectId: parsed.data.projectId,
        fromStatusId: created.id,
        toStatusId: status.id,
      },
    ]);
    if (transitionValues.length > 0) {
      await db.insert(workflowTransitions).values(transitionValues);
    }
    revalidateProjects(parsed.data.projectId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create status.");
  }
}

export async function changeProjectStatusAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = projectLifecycleSchema.safeParse({
      projectId: formData.get("projectId"),
      status: formData.get("status"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid project status.");
    }
    const project = await getProjectById(parsed.data.projectId);
    if (!project) {
      return fail("Project not found.");
    }
    const membership = await getProjectMembership(project.id, actor.id);
    if (!canChangeProjectLifecycle(actor, membership?.role ?? null)) {
      return fail("You do not have permission to change this project's lifecycle.");
    }
    if (!canTransitionProjectStatus(project.status as ProjectStatus, parsed.data.status)) {
      return fail("That project status change is not allowed.");
    }
    await db
      .update(projects)
      .set({
        status: parsed.data.status,
        archivedAt:
          parsed.data.status === "ARCHIVED" ? project.archivedAt ?? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(projects.id, project.id));
    await writeAuditLog({
      actorId: actor.id,
      action: "project.status_changed",
      entityType: "project",
      entityId: project.id,
      beforeData: { status: project.status },
      afterData: { status: parsed.data.status },
    });
    const { dispatchProjectWorkflow } = await import("@/services/automation/engine");
    await dispatchProjectWorkflow({
      trigger: "project.status_changed",
      projectId: project.id,
      entityType: "project",
      entityId: project.id,
      actorUserId: actor.id,
      payload: { status: parsed.data.status },
    });
    revalidateProjects(project.id);
    return ok({ id: project.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to change project status.");
  }
}

export async function toggleProjectFavoriteAction(
  projectId: string,
): Promise<ActionResult<{ favorite: boolean }>> {
  try {
    const actor = await requireAuth();
    const project = await getProjectById(projectId);
    if (!project) {
      return fail("Project not found.");
    }
    const membership = await getProjectMembership(project.id, actor.id);
    if (!canViewProject(actor, membership?.role ?? null)) {
      return fail("You do not have permission to favorite this project.");
    }
    const [existing] = await db
      .select()
      .from(projectFavorites)
      .where(
        and(eq(projectFavorites.projectId, projectId), eq(projectFavorites.userId, actor.id)),
      )
      .limit(1);
    if (existing) {
      await db
        .delete(projectFavorites)
        .where(
          and(eq(projectFavorites.projectId, projectId), eq(projectFavorites.userId, actor.id)),
        );
      revalidateProjects(projectId);
      return ok({ favorite: false });
    }
    await db.insert(projectFavorites).values({ projectId, userId: actor.id });
    revalidateProjects(projectId);
    return ok({ favorite: true });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update favorite.");
  }
}
