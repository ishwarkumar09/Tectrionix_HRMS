"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { requireAuth, requirePermission } from "@/lib/permissions";
import {
  addHoliday,
  applyForLeave,
  approveLeaveRequest,
  cancelLeaveRequest,
  rejectLeaveRequest,
} from "@/services/leave";

function revalidateLeave() {
  revalidatePath("/");
  revalidatePath("/leave");
  revalidatePath("/notifications");
  revalidatePath("/plan");
}

export async function applyLeaveAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const created = await applyForLeave({
      userId: actor.id,
      leaveTypeId: String(formData.get("leaveTypeId") ?? ""),
      startDate: String(formData.get("startDate") ?? ""),
      endDate: String(formData.get("endDate") ?? ""),
      isHalfDay: String(formData.get("isHalfDay") ?? "") === "on",
      halfDayPeriod: String(formData.get("halfDayPeriod") ?? "") || null,
      reason: String(formData.get("reason") ?? ""),
    });
    revalidateLeave();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to submit leave.");
  }
}

export async function cancelLeaveAction(requestId: string): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    await cancelLeaveRequest({ userId: actor.id, requestId });
    revalidateLeave();
    return ok({ id: requestId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to cancel leave.");
  }
}

export async function approveLeaveAction(
  requestId: string,
  comment?: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    await approveLeaveRequest({ actor, requestId, comment });
    revalidateLeave();
    return ok({ id: requestId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to approve leave.");
  }
}

export async function rejectLeaveAction(
  requestId: string,
  comment?: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    await rejectLeaveRequest({ actor, requestId, comment });
    revalidateLeave();
    return ok({ id: requestId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to reject leave.");
  }
}

export async function addHolidayAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const created = await addHoliday({
      actorId: actor.id,
      name: String(formData.get("name") ?? ""),
      holidayDate: String(formData.get("holidayDate") ?? ""),
    });
    revalidateLeave();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to add the holiday.");
  }
}
