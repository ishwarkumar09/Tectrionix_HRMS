"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { projectDashboards } from "@/db/schema";
import { getProjectDashboardById } from "@/db/queries/project-analytics";
import { getProjectById, getProjectMembership } from "@/db/queries/projects";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { parseDashboardWidgets } from "@/lib/project-analytics";
import { requireAuth } from "@/lib/permissions";
import { canViewProject, isProjectAdmin } from "@/lib/project-access";
import { dashboardDeleteSchema, dashboardWriteSchema } from "@/lib/validators/projects";

function revalidateAnalytics(projectId: string) {
  revalidatePath(`/projects/${projectId}/dashboard`);
  revalidatePath(`/projects/${projectId}/reports`);
  revalidatePath(`/projects/${projectId}/filters`);
}

export async function saveProjectDashboardAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = dashboardWriteSchema.safeParse({
      projectId: formData.get("projectId"),
      name: formData.get("name"),
      visibility: formData.get("visibility") ?? "PRIVATE",
      widgets: formData.get("widgets"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid dashboard.");
    }
    const project = await getProjectById(parsed.data.projectId);
    if (!project || project.archivedAt) {
      return fail("Project not found.");
    }
    const membership = await getProjectMembership(project.id, actor.id);
    if (!canViewProject(actor, membership?.role ?? null)) {
      return fail("You cannot save dashboards for this project.");
    }
    const widgets = parseDashboardWidgets(parsed.data.widgets.split(",").map((item) => item.trim()));
    if (widgets.length === 0) {
      return fail("Select at least one registered widget.");
    }
    const [created] = await db
      .insert(projectDashboards)
      .values({
        projectId: project.id,
        ownerId: actor.id,
        name: parsed.data.name,
        visibility: parsed.data.visibility,
        widgets,
      })
      .returning({ id: projectDashboards.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "project_dashboard.created",
      entityType: "project_dashboard",
      entityId: created.id,
      afterData: { widgets },
    });
    revalidateAnalytics(project.id);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to save the dashboard.");
  }
}

export async function deleteProjectDashboardAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAuth();
    const parsed = dashboardDeleteSchema.safeParse({
      dashboardId: formData.get("dashboardId"),
      projectId: formData.get("projectId"),
    });
    if (!parsed.success) {
      return fail("Invalid dashboard.");
    }
    const dashboard = await getProjectDashboardById(parsed.data.dashboardId);
    if (!dashboard || dashboard.projectId !== parsed.data.projectId) {
      return fail("Dashboard not found.");
    }
    const membership = await getProjectMembership(parsed.data.projectId, actor.id);
    if (!canViewProject(actor, membership?.role ?? null)) {
      return fail("You cannot delete this dashboard.");
    }
    if (dashboard.ownerId !== actor.id && !isProjectAdmin(actor)) {
      return fail("Only the owner can delete this dashboard.");
    }
    await db.delete(projectDashboards).where(eq(projectDashboards.id, dashboard.id));
    await writeAuditLog({
      actorId: actor.id,
      action: "project_dashboard.deleted",
      entityType: "project_dashboard",
      entityId: dashboard.id,
    });
    revalidateAnalytics(parsed.data.projectId);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to delete the dashboard.");
  }
}
