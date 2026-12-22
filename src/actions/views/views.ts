"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { issues, savedViews } from "@/db/schema";
import { getIssueById, getProjectMembership, writeActivityLog } from "@/db/queries/projects";
import { getSavedViewById } from "@/db/queries/views";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { requireAuth } from "@/lib/permissions";
import { canUpdateIssue, canViewProject, isProjectAdmin } from "@/lib/project-access";
import { LIST_VIEW_COLUMNS } from "@/lib/project-constants";
import {
  deleteSavedViewSchema,
  issueScheduleSchema,
  savedViewSchema,
} from "@/lib/validators/projects";

function revalidateViews(projectId: string) {
  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/views`);
  revalidatePath(`/projects/${projectId}/filters`);
  revalidatePath("/projects/roadmap");
}

export async function saveWorkViewAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireAuth();
    const parsed = savedViewSchema.safeParse({
      projectId: formData.get("projectId"),
      name: formData.get("name"),
      viewType: formData.get("viewType"),
      visibility: formData.get("visibility") ?? "PRIVATE",
      queryConfig: formData.get("queryConfig") ?? "{}",
      columns: formData.get("columns") ?? LIST_VIEW_COLUMNS.join(","),
      sort: formData.get("sort") ?? "",
      description: formData.get("description") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid saved view.");
    }
    const membership = await getProjectMembership(parsed.data.projectId, user.id);
    if (!canViewProject(user, membership?.role ?? null)) {
      return fail("You cannot save views for this project.");
    }
    let queryConfig: Record<string, string> = {};
    try {
      const decoded = JSON.parse(parsed.data.queryConfig) as unknown;
      if (decoded && typeof decoded === "object" && !Array.isArray(decoded)) {
        queryConfig = Object.fromEntries(
          Object.entries(decoded as Record<string, unknown>).map(([key, value]) => [key, String(value ?? "")]),
        );
      }
    } catch {
      return fail("Saved view filters are invalid.");
    }
    const columns = parsed.data.columns
      .split(",")
      .filter((column) => LIST_VIEW_COLUMNS.includes(column as (typeof LIST_VIEW_COLUMNS)[number]));
    const [row] = await db
      .insert(savedViews)
      .values({
        projectId: parsed.data.projectId,
        ownerId: user.id,
        name: parsed.data.name,
        description: parsed.data.description,
        viewType: parsed.data.viewType,
        visibility: parsed.data.visibility,
        queryConfig,
        columns: columns.length > 0 ? columns : [...LIST_VIEW_COLUMNS],
        sort: parsed.data.sort,
      })
      .returning({ id: savedViews.id });
    await writeAuditLog({
      actorId: user.id,
      action: "saved_view.create",
      entityType: "saved_view",
      entityId: row.id,
      afterData: parsed.data,
    });
    revalidateViews(parsed.data.projectId);
    return ok({ id: row.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to save the view.");
  }
}

export async function deleteWorkViewAction(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireAuth();
    const parsed = deleteSavedViewSchema.safeParse({
      viewId: formData.get("viewId"),
      projectId: formData.get("projectId"),
    });
    if (!parsed.success) {
      return fail("Invalid saved view.");
    }
    const view = await getSavedViewById(parsed.data.viewId);
    if (!view || view.projectId !== parsed.data.projectId) {
      return fail("Saved view not found.");
    }
    const membership = await getProjectMembership(parsed.data.projectId, user.id);
    if (!canViewProject(user, membership?.role ?? null)) {
      return fail("You cannot delete this view.");
    }
    if (view.ownerId !== user.id && !isProjectAdmin(user)) {
      return fail("Only the owner can delete this saved view.");
    }
    await db.delete(savedViews).where(eq(savedViews.id, view.id));
    await writeAuditLog({
      actorId: user.id,
      action: "saved_view.delete",
      entityType: "saved_view",
      entityId: view.id,
    });
    revalidateViews(parsed.data.projectId);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to delete the view.");
  }
}

export async function updateIssueScheduleAction(formData: FormData): Promise<ActionResult> {
  try {
    const user = await requireAuth();
    const parsed = issueScheduleSchema.safeParse({
      issueId: formData.get("issueId"),
      startDate: formData.get("startDate") ?? "",
      dueDate: formData.get("dueDate") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid schedule dates.");
    }
    if (parsed.data.startDate && parsed.data.dueDate && parsed.data.startDate > parsed.data.dueDate) {
      return fail("Start date must be on or before the due date.");
    }
    const issue = await getIssueById(parsed.data.issueId);
    if (!issue) {
      return fail("Issue not found.");
    }
    const membership = await getProjectMembership(issue.projectId, user.id);
    if (!canUpdateIssue(user, membership?.role ?? null, issue)) {
      return fail("You cannot reschedule this issue.");
    }
    await db
      .update(issues)
      .set({
        startDate: parsed.data.startDate,
        dueDate: parsed.data.dueDate,
        updatedAt: new Date(),
      })
      .where(eq(issues.id, issue.id));
    await writeActivityLog({
      issueId: issue.id,
      actorId: user.id,
      entityType: "issue",
      entityId: issue.id,
      action: "issue.schedule_changed",
      meta: {
        before: { startDate: issue.startDate, dueDate: issue.dueDate },
        after: { startDate: parsed.data.startDate, dueDate: parsed.data.dueDate },
      },
    });
    revalidateViews(issue.projectId);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update the schedule.");
  }
}
