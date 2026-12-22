"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { goalCheckins, goalComments, keyResults, objectives } from "@/db/schema";
import { getEmployeeByUserId, getEmployeeRecord } from "@/db/queries/employees";
import { getKeyResult, getObjective, listKeyResults } from "@/db/queries/talent";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { notificationDedupeKey, writeNotification } from "@/lib/notifications";
import { hasPermission, requireAnyPermission } from "@/lib/permissions";
import { canAccessObjective } from "@/lib/talent-access";
import { averageProgress, keyResultProgress } from "@/lib/talent-constants";
import {
  goalCheckinSchema,
  goalCommentSchema,
  keyResultProgressSchema,
  keyResultWriteSchema,
  objectiveWriteSchema,
} from "@/lib/validators/talent";

function revalidateGoals(id?: string) {
  revalidatePath("/talent/my-goals");
  revalidatePath("/talent/goals");
  revalidatePath("/talent/reports");
  if (id) {
    revalidatePath(`/talent/goals/${id}`);
  }
}

export async function createObjectiveAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAnyPermission(["goals.manage", "goals.read_self"]);
    const parsed = objectiveWriteSchema.safeParse({
      title: formData.get("title"),
      description: formData.get("description") ?? "",
      level: formData.get("level"),
      ownerEmployeeId: formData.get("ownerEmployeeId") ?? "",
      departmentId: formData.get("departmentId") ?? "",
      parentId: formData.get("parentId") ?? "",
      periodKind: formData.get("periodKind"),
      year: formData.get("year"),
      quarter: formData.get("quarter") ?? "",
      visibility: formData.get("visibility") ?? "ORGANIZATION",
      dueDate: formData.get("dueDate") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid objective.");
    }
    const viewer = await getEmployeeByUserId(actor.id);
    const manage = hasPermission(actor, "goals.manage");
    if (!manage) {
      if (parsed.data.level !== "INDIVIDUAL") {
        return fail("Employees can create individual goals only.");
      }
      if (!viewer) {
        return fail("A linked employee record is required.");
      }
    }
    const ownerEmployeeId = manage
      ? parsed.data.ownerEmployeeId
      : viewer?.id ?? null;
    const status = manage ? "ACTIVE" : "PENDING_APPROVAL";
    const [created] = await db
      .insert(objectives)
      .values({
        ...parsed.data,
        ownerEmployeeId,
        status,
        createdByUserId: actor.id,
      })
      .returning({ id: objectives.id });
    if (!manage && ownerEmployeeId) {
      const owner = await getEmployeeRecord(ownerEmployeeId);
      if (owner?.managerId) {
        const manager = await getEmployeeRecord(owner.managerId);
        if (manager?.userId) {
          await writeNotification({
            userId: manager.userId,
            type: "goals.submitted",
            title: "Goal submitted for approval",
            message: parsed.data.title,
            entityType: "objective",
            entityId: created.id,
            dedupeKey: notificationDedupeKey("goals.submitted", created.id),
          });
        }
      }
    }
    await writeAuditLog({
      actorId: actor.id,
      action: "goals.objective_created",
      entityType: "objective",
      entityId: created.id,
    });
    revalidateGoals(created.id);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create objective.");
  }
}

export async function reviewObjectiveAction(
  objectiveId: string,
  decision: "ACTIVE" | "CANCELLED",
): Promise<ActionResult> {
  try {
    const actor = await requireAnyPermission(["goals.manage", "performance.review"]);
    const objective = await getObjective(objectiveId);
    if (!objective) {
      return fail("Objective not found.");
    }
    if (objective.status !== "PENDING_APPROVAL") {
      return fail("Only pending goals can be reviewed.");
    }
    if (!(await canAccessObjective(actor, objective))) {
      return fail("You cannot review this goal.");
    }
    await db
      .update(objectives)
      .set({ status: decision, updatedAt: new Date() })
      .where(eq(objectives.id, objectiveId));
    await writeAuditLog({
      actorId: actor.id,
      action: decision === "ACTIVE" ? "goals.objective_approved" : "goals.objective_rejected",
      entityType: "objective",
      entityId: objectiveId,
    });
    revalidateGoals(objectiveId);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to review goal.");
  }
}

export async function completeObjectiveAction(objectiveId: string): Promise<ActionResult> {
  try {
    const actor = await requireAnyPermission(["goals.manage", "goals.read_self"]);
    const objective = await getObjective(objectiveId);
    if (!objective) {
      return fail("Objective not found.");
    }
    if (!(await canAccessObjective(actor, objective))) {
      return fail("You cannot update this goal.");
    }
    await db
      .update(objectives)
      .set({ status: "COMPLETED", progress: "100.00", updatedAt: new Date() })
      .where(eq(objectives.id, objectiveId));
    revalidateGoals(objectiveId);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to complete goal.");
  }
}

export async function createKeyResultAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAnyPermission(["goals.manage", "goals.read_self"]);
    const parsed = keyResultWriteSchema.safeParse({
      objectiveId: formData.get("objectiveId"),
      title: formData.get("title"),
      targetValue: formData.get("targetValue"),
      unit: formData.get("unit") ?? "%",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid key result.");
    }
    const objective = await getObjective(parsed.data.objectiveId);
    if (!objective) {
      return fail("Objective not found.");
    }
    if (!(await canAccessObjective(actor, objective))) {
      return fail("You cannot update this goal.");
    }
    const [created] = await db
      .insert(keyResults)
      .values(parsed.data)
      .returning({ id: keyResults.id });
    revalidateGoals(objective.id);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to add key result.");
  }
}

export async function updateKeyResultProgressAction(
  formData: FormData,
): Promise<ActionResult> {
  try {
    const actor = await requireAnyPermission(["goals.manage", "goals.read_self"]);
    const parsed = keyResultProgressSchema.safeParse({
      keyResultId: formData.get("keyResultId"),
      currentValue: formData.get("currentValue"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid progress.");
    }
    const keyResult = await getKeyResult(parsed.data.keyResultId);
    if (!keyResult) {
      return fail("Key result not found.");
    }
    const objective = await getObjective(keyResult.objectiveId);
    if (!objective || !(await canAccessObjective(actor, objective))) {
      return fail("You cannot update this goal.");
    }
    const progress = keyResultProgress(parsed.data.currentValue, keyResult.targetValue);
    await db
      .update(keyResults)
      .set({ currentValue: parsed.data.currentValue, progress })
      .where(eq(keyResults.id, keyResult.id));
    const siblings = await listKeyResults(objective.id);
    const nextProgress = averageProgress(
      siblings.map((row) => (row.id === keyResult.id ? progress : row.progress)),
    );
    await db
      .update(objectives)
      .set({ progress: nextProgress, updatedAt: new Date() })
      .where(eq(objectives.id, objective.id));
    revalidateGoals(objective.id);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update progress.");
  }
}

export async function createGoalCheckinAction(
  formData: FormData,
): Promise<ActionResult> {
  try {
    const actor = await requireAnyPermission(["goals.manage", "goals.read_self", "performance.review"]);
    const parsed = goalCheckinSchema.safeParse({
      objectiveId: formData.get("objectiveId"),
      progress: formData.get("progress"),
      confidence: formData.get("confidence"),
      comment: formData.get("comment") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid check-in.");
    }
    const objective = await getObjective(parsed.data.objectiveId);
    if (!objective || !(await canAccessObjective(actor, objective))) {
      return fail("You cannot check in on this goal.");
    }
    const viewer = await getEmployeeByUserId(actor.id);
    if (!viewer) {
      return fail("A linked employee record is required.");
    }
    await db.insert(goalCheckins).values({
      objectiveId: parsed.data.objectiveId,
      employeeId: viewer.id,
      progress: parsed.data.progress.toFixed(2),
      confidence: parsed.data.confidence,
      comment: parsed.data.comment,
    });
    await db
      .update(objectives)
      .set({
        progress: parsed.data.progress.toFixed(2),
        confidence: parsed.data.confidence,
        updatedAt: new Date(),
      })
      .where(eq(objectives.id, objective.id));
    revalidateGoals(objective.id);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to save check-in.");
  }
}

export async function createGoalCommentAction(
  formData: FormData,
): Promise<ActionResult> {
  try {
    const actor = await requireAnyPermission(["goals.manage", "goals.read_self", "performance.review"]);
    const parsed = goalCommentSchema.safeParse({
      objectiveId: formData.get("objectiveId"),
      body: formData.get("body"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid comment.");
    }
    const objective = await getObjective(parsed.data.objectiveId);
    if (!objective || !(await canAccessObjective(actor, objective))) {
      return fail("You cannot comment on this goal.");
    }
    const viewer = await getEmployeeByUserId(actor.id);
    if (!viewer) {
      return fail("A linked employee record is required.");
    }
    await db.insert(goalComments).values({
      objectiveId: parsed.data.objectiveId,
      employeeId: viewer.id,
      body: parsed.data.body,
    });
    revalidateGoals(objective.id);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to add comment.");
  }
}
