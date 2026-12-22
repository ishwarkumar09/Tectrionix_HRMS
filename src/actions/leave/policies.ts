"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { holidays, leavePolicies, leaveTypes } from "@/db/schema";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { requirePermission } from "@/lib/permissions";
import {
  holidayWriteSchema,
  leavePolicyWriteSchema,
  leaveTypeWriteSchema,
} from "@/lib/validators/leave";
import { ensureLeaveBalancesForAllEmployees } from "@/services/leave/balances";

function revalidateLeaveAdmin() {
  revalidatePath("/leave/policies");
  revalidatePath("/leave/my-requests");
  revalidatePath("/leave/calendar");
}

export async function createLeaveTypeAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("leave.manage_policy");
    const parsed = leaveTypeWriteSchema.safeParse({
      name: formData.get("name"),
      code: formData.get("code"),
      description: formData.get("description") ?? "",
      isPaid: formData.get("isPaid") === "on",
      requiresApproval: formData.get("requiresApproval") === "on",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid leave type.");
    }

    const [created] = await db
      .insert(leaveTypes)
      .values(parsed.data)
      .returning({ id: leaveTypes.id });

    await writeAuditLog({
      actorId: actor.id,
      action: "leave.type_created",
      entityType: "leave_type",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateLeaveAdmin();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create leave type.");
  }
}

export async function createLeavePolicyAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("leave.manage_policy");
    const parsed = leavePolicyWriteSchema.safeParse({
      name: formData.get("name"),
      leaveTypeId: formData.get("leaveTypeId"),
      annualAllowance: formData.get("annualAllowance"),
      carryForwardLimit: formData.get("carryForwardLimit") ?? 0,
      allowNegativeBalance: formData.get("allowNegativeBalance") === "on",
      halfDayAllowed: formData.get("halfDayAllowed") === "on",
      requiresReason: formData.get("requiresReason") === "on",
      minNoticeDays: formData.get("minNoticeDays") ?? 0,
      maxDurationDays: formData.get("maxDurationDays") ?? "",
      sandwichPolicy: formData.get("sandwichPolicy") === "on",
      probationRestricted: formData.get("probationRestricted") === "on",
      requiresAttachment: formData.get("requiresAttachment") === "on",
      approvalLevels: formData.get("approvalLevels") ?? 1,
      accrualType: formData.get("accrualType"),
      effectiveFrom: formData.get("effectiveFrom"),
      effectiveTo: formData.get("effectiveTo") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid leave policy.");
    }

    const [created] = await db
      .insert(leavePolicies)
      .values(parsed.data)
      .returning({ id: leavePolicies.id });

    await ensureLeaveBalancesForAllEmployees();
    await writeAuditLog({
      actorId: actor.id,
      action: "leave.policy_created",
      entityType: "leave_policy",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateLeaveAdmin();
    return ok({ id: created.id });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to create leave policy.",
    );
  }
}

export async function updateLeavePolicyAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("leave.manage_policy");
    const policyId = String(formData.get("policyId") ?? "");
    if (!policyId) {
      return fail("Leave policy is required.");
    }
    const parsed = leavePolicyWriteSchema.safeParse({
      name: formData.get("name"),
      leaveTypeId: formData.get("leaveTypeId"),
      annualAllowance: formData.get("annualAllowance"),
      carryForwardLimit: formData.get("carryForwardLimit") ?? 0,
      allowNegativeBalance: formData.get("allowNegativeBalance") === "on",
      halfDayAllowed: formData.get("halfDayAllowed") === "on",
      requiresReason: formData.get("requiresReason") === "on",
      minNoticeDays: formData.get("minNoticeDays") ?? 0,
      maxDurationDays: formData.get("maxDurationDays") ?? "",
      sandwichPolicy: formData.get("sandwichPolicy") === "on",
      probationRestricted: formData.get("probationRestricted") === "on",
      requiresAttachment: formData.get("requiresAttachment") === "on",
      approvalLevels: formData.get("approvalLevels") ?? 1,
      accrualType: formData.get("accrualType"),
      effectiveFrom: formData.get("effectiveFrom"),
      effectiveTo: formData.get("effectiveTo") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid leave policy.");
    }

    const [existing] = await db
      .select({ id: leavePolicies.id })
      .from(leavePolicies)
      .where(eq(leavePolicies.id, policyId))
      .limit(1);
    if (!existing) {
      return fail("Leave policy was not found.");
    }

    await db.update(leavePolicies).set(parsed.data).where(eq(leavePolicies.id, policyId));
    await ensureLeaveBalancesForAllEmployees();
    await writeAuditLog({
      actorId: actor.id,
      action: "leave.policy_updated",
      entityType: "leave_policy",
      entityId: policyId,
      afterData: parsed.data,
    });
    revalidateLeaveAdmin();
    return ok({ id: policyId });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to update leave policy.",
    );
  }
}

export async function createHolidayAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("leave.manage_policy");
    const parsed = holidayWriteSchema.safeParse({
      name: formData.get("name"),
      holidayDate: formData.get("holidayDate"),
      scope: formData.get("scope") ?? "ORGANIZATION",
      departmentId: formData.get("departmentId") ?? "",
      officeId: formData.get("officeId") ?? "",
      isOptional: formData.get("isOptional") === "on",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid holiday.");
    }

    const [created] = await db
      .insert(holidays)
      .values({
        name: parsed.data.name,
        holidayDate: parsed.data.holidayDate,
        scope: parsed.data.scope,
        departmentId: parsed.data.departmentId ?? null,
        officeId: parsed.data.officeId ?? null,
        isOptional: parsed.data.isOptional,
      })
      .returning({ id: holidays.id });

    await writeAuditLog({
      actorId: actor.id,
      action: "leave.holiday_created",
      entityType: "holiday",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateLeaveAdmin();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create holiday.");
  }
}

export async function deleteHolidayAction(
  holidayId: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("leave.manage_policy");
    await db.delete(holidays).where(eq(holidays.id, holidayId));
    await writeAuditLog({
      actorId: actor.id,
      action: "leave.holiday_deleted",
      entityType: "holiday",
      entityId: holidayId,
    });
    revalidateLeaveAdmin();
    return ok({ id: holidayId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to delete holiday.");
  }
}
