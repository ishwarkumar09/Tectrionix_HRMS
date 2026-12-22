"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { exitClearanceItems, exitInterviews, exitRequests } from "@/db/schema";
import { getEmployeeByUserId, getEmployeeRecord } from "@/db/queries/employees";
import {
  getClearanceItem,
  getExitInterview,
  getExitRequest,
  listClearanceItems,
  listExitRequests,
} from "@/db/queries/hiring";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { DEFAULT_CLEARANCE_ITEMS } from "@/lib/hiring-constants";
import { hasPermission, requireAnyPermission, requirePermission } from "@/lib/permissions";
import { applyEmploymentStatusChange } from "@/services/employees/status";
import {
  clearanceUpdateSchema,
  exitInterviewSchema,
  exitRequestSchema,
  exitReviewSchema,
} from "@/lib/validators/hiring";

function revalidateExits(exitId?: string) {
  revalidatePath("/people/exits");
  revalidatePath("/people/my-exit");
  if (exitId) {
    revalidatePath(`/people/exits/${exitId}`);
  }
}

async function startClearance(exitRequestId: string) {
  const existing = await listClearanceItems(exitRequestId);
  if (existing.length > 0) {
    return;
  }
  await db.insert(exitClearanceItems).values(
    DEFAULT_CLEARANCE_ITEMS.map((item, index) => ({
      exitRequestId,
      title: item.title,
      ownerRole: item.ownerRole,
      status: "PENDING",
      sortOrder: index + 1,
    })),
  );
}

export async function submitExitRequestAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAnyPermission(["lifecycle.read_self", "lifecycle.manage"]);
    const parsed = exitRequestSchema.safeParse({
      employeeId: formData.get("employeeId") ?? "",
      kind: formData.get("kind"),
      reason: formData.get("reason"),
      lastWorkingDay: formData.get("lastWorkingDay"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid exit request.");
    }

    const viewer = await getEmployeeByUserId(actor.id);
    const employeeId =
      parsed.data.kind === "TERMINATION"
        ? parsed.data.employeeId
        : viewer?.id ?? parsed.data.employeeId;
    if (!employeeId) {
      return fail("Choose an employee.");
    }
    if (parsed.data.kind === "TERMINATION" && !hasPermission(actor, "lifecycle.manage")) {
      return fail("Only HR can start a termination.");
    }
    if (
      parsed.data.kind === "RESIGNATION" &&
      viewer?.id !== employeeId &&
      !hasPermission(actor, "lifecycle.manage")
    ) {
      return fail("You can only submit your own resignation.");
    }

    const employee = await getEmployeeRecord(employeeId);
    if (!employee) {
      return fail("Employee not found.");
    }
    if (!["ACTIVE", "ON_LEAVE"].includes(employee.employmentStatus)) {
      return fail("This employee is not currently active.");
    }

    const open = (await listExitRequests({ employeeId })).find((row) =>
      ["PENDING_MANAGER", "PENDING_HR", "CLEARANCE"].includes(row.status),
    );
    if (open) {
      return fail("An exit request is already in progress.");
    }

    const [created] = await db
      .insert(exitRequests)
      .values({
        employeeId,
        kind: parsed.data.kind,
        status: parsed.data.kind === "TERMINATION" ? "PENDING_HR" : "PENDING_MANAGER",
        reason: parsed.data.reason,
        lastWorkingDay: parsed.data.lastWorkingDay,
        requestedByEmployeeId: viewer?.id ?? null,
      })
      .returning({ id: exitRequests.id });

    await writeAuditLog({
      actorId: actor.id,
      action: "lifecycle.exit_submitted",
      entityType: "exit_request",
      entityId: created.id,
    });
    revalidateExits(created.id);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to submit exit request.");
  }
}

export async function reviewExitRequestAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAnyPermission(["lifecycle.approve", "lifecycle.manage"]);
    const parsed = exitReviewSchema.safeParse({
      exitRequestId: formData.get("exitRequestId"),
      decision: formData.get("decision"),
      note: formData.get("note") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid exit review.");
    }

    const request = await getExitRequest(parsed.data.exitRequestId);
    if (!request) {
      return fail("Exit request not found.");
    }
    const employee = await getEmployeeRecord(request.employeeId);
    if (!employee) {
      return fail("Employee not found.");
    }

    const viewer = await getEmployeeByUserId(actor.id);
    if (request.status === "PENDING_MANAGER") {
      if (
        !hasPermission(actor, "lifecycle.manage") &&
        viewer?.id !== employee.managerId
      ) {
        return fail("Only the reporting manager or HR can review this resignation.");
      }
      await db
        .update(exitRequests)
        .set({
          status: parsed.data.decision === "APPROVED" ? "PENDING_HR" : "REJECTED",
          managerNote: parsed.data.note,
          updatedAt: new Date(),
        })
        .where(eq(exitRequests.id, request.id));
    } else if (request.status === "PENDING_HR") {
      if (!hasPermission(actor, "lifecycle.manage")) {
        return fail("Only HR can complete this review.");
      }
      await db
        .update(exitRequests)
        .set({
          status: parsed.data.decision === "APPROVED" ? "CLEARANCE" : "REJECTED",
          hrNote: parsed.data.note,
          updatedAt: new Date(),
        })
        .where(eq(exitRequests.id, request.id));
      if (parsed.data.decision === "APPROVED") {
        await startClearance(request.id);
      }
    } else {
      return fail("This exit request is not waiting for review.");
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "lifecycle.exit_reviewed",
      entityType: "exit_request",
      entityId: request.id,
      afterData: { decision: parsed.data.decision },
    });
    revalidateExits(request.id);
    return ok({ id: request.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to review exit request.");
  }
}

export async function updateClearanceItemAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAnyPermission(["lifecycle.manage", "lifecycle.approve"]);
    const parsed = clearanceUpdateSchema.safeParse({
      itemId: formData.get("itemId"),
      status: formData.get("status"),
      notes: formData.get("notes") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid clearance item.");
    }

    const item = await getClearanceItem(parsed.data.itemId);
    if (!item) {
      return fail("Clearance item not found.");
    }
    const request = await getExitRequest(item.exitRequestId);
    if (!request || request.status !== "CLEARANCE") {
      return fail("Clearance is not open for this exit.");
    }

    await db
      .update(exitClearanceItems)
      .set({
        status: parsed.data.status,
        notes: parsed.data.notes,
        completedAt: parsed.data.status === "PENDING" ? null : new Date(),
      })
      .where(eq(exitClearanceItems.id, item.id));

    await writeAuditLog({
      actorId: actor.id,
      action: "lifecycle.clearance_updated",
      entityType: "exit_clearance_item",
      entityId: item.id,
      afterData: { status: parsed.data.status },
    });
    revalidateExits(request.id);
    return ok({ id: item.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update clearance.");
  }
}

export async function saveExitInterviewAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("lifecycle.manage");
    const parsed = exitInterviewSchema.safeParse({
      exitRequestId: formData.get("exitRequestId"),
      conductedOn: formData.get("conductedOn"),
      wouldRecommend: formData.get("wouldRecommend") ?? "",
      reasonForLeaving: formData.get("reasonForLeaving") ?? "",
      feedback: formData.get("feedback") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid exit interview.");
    }

    const request = await getExitRequest(parsed.data.exitRequestId);
    if (!request) {
      return fail("Exit request not found.");
    }
    const viewer = await getEmployeeByUserId(actor.id);
    const existing = await getExitInterview(request.id);
    if (existing) {
      await db
        .update(exitInterviews)
        .set({
          conductedOn: parsed.data.conductedOn,
          interviewerEmployeeId: viewer?.id ?? null,
          wouldRecommend: parsed.data.wouldRecommend,
          reasonForLeaving: parsed.data.reasonForLeaving,
          feedback: parsed.data.feedback,
        })
        .where(eq(exitInterviews.id, existing.id));
    } else {
      await db.insert(exitInterviews).values({
        exitRequestId: request.id,
        conductedOn: parsed.data.conductedOn,
        interviewerEmployeeId: viewer?.id ?? null,
        wouldRecommend: parsed.data.wouldRecommend,
        reasonForLeaving: parsed.data.reasonForLeaving,
        feedback: parsed.data.feedback,
      });
    }

    revalidateExits(request.id);
    return ok({ id: request.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to save exit interview.");
  }
}

export async function completeExitAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("lifecycle.manage");
    const exitRequestId = String(formData.get("exitRequestId") ?? "");
    const request = await getExitRequest(exitRequestId);
    if (!request) {
      return fail("Exit request not found.");
    }
    if (request.status !== "CLEARANCE") {
      return fail("Finish clearance before completing the exit.");
    }

    const items = await listClearanceItems(request.id);
    if (items.some((item) => item.status === "PENDING")) {
      return fail("Complete or waive every clearance item first.");
    }
    const interview = await getExitInterview(request.id);
    if (!interview) {
      return fail("Record the exit interview before completing the exit.");
    }

    await applyEmploymentStatusChange({
      actorId: actor.id,
      employeeId: request.employeeId,
      status: request.kind === "TERMINATION" ? "TERMINATED" : "RESIGNED",
      notes: request.reason,
    });
    await db
      .update(exitRequests)
      .set({ status: "COMPLETED", updatedAt: new Date() })
      .where(eq(exitRequests.id, request.id));

    await writeAuditLog({
      actorId: actor.id,
      action: "lifecycle.exit_completed",
      entityType: "exit_request",
      entityId: request.id,
    });
    revalidateExits(request.id);
    revalidatePath(`/people/employees/${request.employeeId}`);
    return ok({ id: request.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to complete exit.");
  }
}

export async function cancelExitRequestAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAnyPermission(["lifecycle.read_self", "lifecycle.manage"]);
    const exitRequestId = String(formData.get("exitRequestId") ?? "");
    const request = await getExitRequest(exitRequestId);
    if (!request) {
      return fail("Exit request not found.");
    }
    if (!["PENDING_MANAGER", "PENDING_HR"].includes(request.status)) {
      return fail("This exit request can no longer be cancelled.");
    }
    const viewer = await getEmployeeByUserId(actor.id);
    if (viewer?.id !== request.employeeId && !hasPermission(actor, "lifecycle.manage")) {
      return fail("You cannot cancel this exit request.");
    }

    await db
      .update(exitRequests)
      .set({ status: "CANCELLED", updatedAt: new Date() })
      .where(eq(exitRequests.id, request.id));
    revalidateExits(request.id);
    return ok({ id: request.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to cancel exit request.");
  }
}
