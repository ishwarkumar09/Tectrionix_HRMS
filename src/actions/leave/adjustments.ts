"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  employeeLeaveBalances,
  leaveBalanceTransactions,
  leaveBlackoutDates,
} from "@/db/schema";
import { getEmployeeLeaveBalance } from "@/db/queries/leave";
import { getEmployeeRecord } from "@/db/queries/employees";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { computeAvailableBalance } from "@/lib/leave-calculations";
import { requirePermission } from "@/lib/permissions";
import { leaveAdjustSchema, leaveBlackoutSchema } from "@/lib/validators/workforce";
import { ensureLeaveBalancesForEmployee } from "@/services/leave/balances";

function revalidateLeaveAdmin() {
  revalidatePath("/leave/policies");
  revalidatePath("/leave/my-requests");
  revalidatePath("/leave/calendar");
}

export async function adjustLeaveBalanceAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("leave.adjust");
    const parsed = leaveAdjustSchema.safeParse({
      employeeId: formData.get("employeeId"),
      leavePolicyId: formData.get("leavePolicyId"),
      periodYear: formData.get("periodYear"),
      amount: formData.get("amount"),
      description: formData.get("description"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid leave adjustment.");
    }
    const employee = await getEmployeeRecord(parsed.data.employeeId);
    if (!employee) {
      return fail("Employee not found.");
    }
    await ensureLeaveBalancesForEmployee(employee.id, parsed.data.periodYear);
    const balance = await getEmployeeLeaveBalance(
      employee.id,
      parsed.data.leavePolicyId,
      parsed.data.periodYear,
    );
    if (!balance) {
      return fail("Leave balance not found.");
    }

    await db.transaction(async (tx) => {
      const [locked] = await tx
        .select()
        .from(employeeLeaveBalances)
        .where(eq(employeeLeaveBalances.id, balance.id))
        .for("update")
        .limit(1);
      if (!locked) {
        throw new Error("Leave balance not found.");
      }
      const adjusted = Number(locked.adjusted) + parsed.data.amount;
      const available = computeAvailableBalance({
        openingBalance: Number(locked.openingBalance),
        accrued: Number(locked.accrued),
        used: Number(locked.used),
        adjusted,
      });
      await tx
        .update(employeeLeaveBalances)
        .set({ adjusted, available, updatedAt: new Date() })
        .where(eq(employeeLeaveBalances.id, locked.id));
      await tx.insert(leaveBalanceTransactions).values({
        employeeId: employee.id,
        leavePolicyId: parsed.data.leavePolicyId,
        transactionType: "ADJUSTMENT",
        amount: parsed.data.amount,
        description: parsed.data.description,
        createdBy: actor.id,
      });
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "leave.adjusted",
      entityType: "employee_leave_balance",
      entityId: balance.id,
      afterData: parsed.data,
    });
    revalidateLeaveAdmin();
    revalidatePath(`/people/employees/${employee.id}`);
    return ok({ id: balance.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to adjust leave.");
  }
}

export async function createLeaveBlackoutAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("leave.manage_policy");
    const parsed = leaveBlackoutSchema.safeParse({
      leavePolicyId: formData.get("leavePolicyId"),
      startDate: formData.get("startDate"),
      endDate: formData.get("endDate"),
      reason: formData.get("reason"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid blackout period.");
    }
    const [created] = await db
      .insert(leaveBlackoutDates)
      .values(parsed.data)
      .returning({ id: leaveBlackoutDates.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "leave.blackout_created",
      entityType: "leave_blackout",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateLeaveAdmin();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create the blackout.");
  }
}

export async function deleteLeaveBlackoutAction(
  blackoutId: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("leave.manage_policy");
    await db.delete(leaveBlackoutDates).where(eq(leaveBlackoutDates.id, blackoutId));
    await writeAuditLog({
      actorId: actor.id,
      action: "leave.blackout_deleted",
      entityType: "leave_blackout",
      entityId: blackoutId,
    });
    revalidateLeaveAdmin();
    return ok({ id: blackoutId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to delete the blackout.");
  }
}
