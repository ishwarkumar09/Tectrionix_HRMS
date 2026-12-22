"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  shiftAssignments,
  shiftRosterDays,
  shiftSwapRequests,
  shifts,
} from "@/db/schema";
import {
  getEmployeeByUserId,
  getEmployeeRecord,
  listManagerLinks,
} from "@/db/queries/employees";
import {
  getShiftById,
  getShiftSwapRequestById,
} from "@/db/queries/workforce";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { canViewEmployee } from "@/lib/employee-access";
import { isLoginAllowedStatus, type EmploymentStatus } from "@/lib/hrms-constants";
import { hasPermission, requireAuth, requirePermission } from "@/lib/permissions";
import { normalizeWeekOffDays } from "@/lib/attendance-break-policy";
import {
  reviewSchema,
  rosterAssignSchema,
  shiftAssignSchema,
  shiftSwapSchema,
  shiftWriteSchema,
} from "@/lib/validators/workforce";
import { resolveEmployeeShift } from "@/services/shifts/resolve";
import { notificationDedupeKey, writeNotification } from "@/lib/notifications";

function revalidateShifts() {
  revalidatePath("/attendance/shifts");
  revalidatePath("/attendance/roster");
  revalidatePath("/attendance/shift-requests");
  revalidatePath("/attendance/my-attendance");
  revalidatePath("/");
}

export async function createShiftAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("shifts.manage");
    const parsed = shiftWriteSchema.safeParse({
      name: formData.get("name"),
      code: formData.get("code"),
      category: formData.get("category"),
      startTime: formData.get("startTime"),
      endTime: formData.get("endTime"),
      crossesMidnight: formData.get("crossesMidnight") === "on",
      breakMinutes: formData.get("breakMinutes") ?? 0,
      weekOffDays: formData.getAll("weekOffDays"),
      overtimeEligible: formData.get("overtimeEligible") === "on",
      minStaffing: formData.get("minStaffing") ?? 0,
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid shift.");
    }
    const [created] = await db
      .insert(shifts)
      .values({
        ...parsed.data,
        startTime: `${parsed.data.startTime}:00`,
        endTime: `${parsed.data.endTime}:00`,
        weekOffDays: normalizeWeekOffDays(parsed.data.weekOffDays),
      })
      .returning({ id: shifts.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "shift.created",
      entityType: "shift",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateShifts();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create the shift.");
  }
}

export async function setShiftActiveAction(
  shiftId: string,
  isActive: boolean,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("shifts.manage");
    await db
      .update(shifts)
      .set({ isActive, updatedAt: new Date() })
      .where(eq(shifts.id, shiftId));
    await writeAuditLog({
      actorId: actor.id,
      action: isActive ? "shift.activated" : "shift.deactivated",
      entityType: "shift",
      entityId: shiftId,
    });
    revalidateShifts();
    return ok({ id: shiftId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update the shift.");
  }
}

export async function assignShiftAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("shifts.manage");
    const parsed = shiftAssignSchema.safeParse({
      shiftId: formData.get("shiftId"),
      employeeId: formData.get("employeeId") ?? "",
      departmentId: formData.get("departmentId") ?? "",
      effectiveFrom: formData.get("effectiveFrom"),
      effectiveTo: formData.get("effectiveTo") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid shift assignment.");
    }
    const shift = await getShiftById(parsed.data.shiftId);
    if (!shift || !shift.isActive) {
      return fail("Choose an active shift.");
    }
    const [created] = await db
      .insert(shiftAssignments)
      .values({
        shiftId: parsed.data.shiftId,
        employeeId: parsed.data.employeeId ?? null,
        departmentId: parsed.data.departmentId ?? null,
        effectiveFrom: parsed.data.effectiveFrom,
        effectiveTo: parsed.data.effectiveTo ?? null,
      })
      .returning({ id: shiftAssignments.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "shift.assigned",
      entityType: "shift_assignment",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateShifts();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to assign the shift.");
  }
}

export async function assignRosterDayAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("shifts.manage");
    const parsed = rosterAssignSchema.safeParse({
      employeeId: formData.get("employeeId"),
      workDate: formData.get("workDate"),
      shiftId: formData.get("shiftId"),
      notes: formData.get("notes") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid roster assignment.");
    }
    const [created] = await db
      .insert(shiftRosterDays)
      .values(parsed.data)
      .onConflictDoUpdate({
        target: [shiftRosterDays.employeeId, shiftRosterDays.workDate],
        set: {
          shiftId: parsed.data.shiftId,
          notes: parsed.data.notes,
          updatedAt: new Date(),
        },
      })
      .returning({ id: shiftRosterDays.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "shift.roster_assigned",
      entityType: "shift_roster_day",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateShifts();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update the roster.");
  }
}

export async function submitShiftSwapAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireAuth();
    if (!hasPermission(user, "shifts.read_self")) {
      return fail("You do not have permission to request a shift swap.");
    }
    const employee = await getEmployeeByUserId(user.id);
    if (!employee) {
      return fail("No employee profile is linked to this account.");
    }
    if (!isLoginAllowedStatus(employee.employmentStatus as EmploymentStatus)) {
      return fail("Inactive employees cannot request shift swaps.");
    }
    const parsed = shiftSwapSchema.safeParse({
      targetEmployeeId: formData.get("targetEmployeeId"),
      requesterDate: formData.get("requesterDate"),
      targetDate: formData.get("targetDate"),
      reason: formData.get("reason"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid shift swap.");
    }
    if (parsed.data.targetEmployeeId === employee.id) {
      return fail("Choose a different employee to swap with.");
    }
    const target = await getEmployeeRecord(parsed.data.targetEmployeeId);
    if (!target) {
      return fail("The selected employee was not found.");
    }
    const requesterShift = await resolveEmployeeShift(
      employee.id,
      parsed.data.requesterDate,
    );
    const targetShift = await resolveEmployeeShift(
      target.id,
      parsed.data.targetDate,
    );
    const [created] = await db
      .insert(shiftSwapRequests)
      .values({
        requesterEmployeeId: employee.id,
        targetEmployeeId: target.id,
        requesterDate: parsed.data.requesterDate,
        targetDate: parsed.data.targetDate,
        requesterShiftId: requesterShift?.id ?? null,
        targetShiftId: targetShift?.id ?? null,
        reason: parsed.data.reason,
        status: "PENDING",
      })
      .returning({ id: shiftSwapRequests.id });
    if (employee.managerId) {
      const manager = await getEmployeeRecord(employee.managerId);
      if (manager) {
        await writeNotification({
          userId: manager.userId,
          type: "shift.swap_submitted",
          title: "Shift swap requested",
          message: `${employee.firstName} ${employee.lastName} requested a shift swap.`,
          entityType: "shift_swap_request",
          entityId: created.id,
          dedupeKey: notificationDedupeKey("shift.swap_submitted", created.id),
        });
      }
    }
    await writeAuditLog({
      actorId: user.id,
      action: "shift.swap_submitted",
      entityType: "shift_swap_request",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateShifts();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to submit the shift swap.");
  }
}

export async function reviewShiftSwapAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireAuth();
    const parsed = reviewSchema.safeParse({
      requestId: formData.get("requestId"),
      decision: formData.get("decision"),
      reviewComment: formData.get("reviewComment") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid review.");
    }
    const request = await getShiftSwapRequestById(parsed.data.requestId);
    if (!request || request.status !== "PENDING") {
      return fail("Only pending shift swaps can be reviewed.");
    }
    const requester = await getEmployeeRecord(request.requesterEmployeeId);
    if (!requester) {
      return fail("Employee record not found.");
    }
    const viewer = await getEmployeeByUserId(user.id);
    const links = await listManagerLinks();
    const canReview =
      hasPermission(user, "shifts.manage") ||
      (hasPermission(user, "shifts.approve") &&
        canViewEmployee(user, requester.id, viewer?.id ?? null, links));
    if (!canReview) {
      return fail("You are not allowed to review this shift swap.");
    }

    const now = new Date();
    await db.transaction(async (tx) => {
      const updated = await tx
        .update(shiftSwapRequests)
        .set({
          status: parsed.data.decision,
          reviewerId: user.id,
          reviewedAt: now,
          reviewComment: parsed.data.reviewComment,
          updatedAt: now,
        })
        .where(
          and(
            eq(shiftSwapRequests.id, request.id),
            eq(shiftSwapRequests.status, "PENDING"),
          ),
        )
        .returning({ id: shiftSwapRequests.id });
      if (updated.length === 0) {
        throw new Error("This shift swap was already reviewed.");
      }
      if (parsed.data.decision !== "APPROVED") {
        return;
      }
      if (request.targetShiftId) {
        await tx
          .insert(shiftRosterDays)
          .values({
            employeeId: request.requesterEmployeeId,
            workDate: request.requesterDate,
            shiftId: request.targetShiftId,
            notes: "Applied from approved shift swap",
          })
          .onConflictDoUpdate({
            target: [shiftRosterDays.employeeId, shiftRosterDays.workDate],
            set: {
              shiftId: request.targetShiftId,
              notes: "Applied from approved shift swap",
              updatedAt: now,
            },
          });
      }
      if (request.requesterShiftId) {
        await tx
          .insert(shiftRosterDays)
          .values({
            employeeId: request.targetEmployeeId,
            workDate: request.targetDate,
            shiftId: request.requesterShiftId,
            notes: "Applied from approved shift swap",
          })
          .onConflictDoUpdate({
            target: [shiftRosterDays.employeeId, shiftRosterDays.workDate],
            set: {
              shiftId: request.requesterShiftId,
              notes: "Applied from approved shift swap",
              updatedAt: now,
            },
          });
      }
    });

    await writeNotification({
      userId: requester.userId,
      type: `shift.swap_${parsed.data.decision.toLowerCase()}`,
      title: `Shift swap ${parsed.data.decision.toLowerCase()}`,
      message: `Your shift swap for ${request.requesterDate} was ${parsed.data.decision.toLowerCase()}.`,
      entityType: "shift_swap_request",
      entityId: request.id,
      dedupeKey: notificationDedupeKey(
        `shift.swap_${parsed.data.decision.toLowerCase()}`,
        request.id,
      ),
    });
    await writeAuditLog({
      actorId: user.id,
      action:
        parsed.data.decision === "APPROVED"
          ? "shift.swap_approved"
          : "shift.swap_rejected",
      entityType: "shift_swap_request",
      entityId: request.id,
    });
    revalidateShifts();
    return ok({ id: request.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to review the shift swap.");
  }
}
