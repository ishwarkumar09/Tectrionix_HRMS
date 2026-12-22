"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { expenseClaims, payrollPeriods, payslipLines, payslips } from "@/db/schema";
import {
  getPayrollPeriod,
  listPayrollItemLines,
  listPayrollItems,
} from "@/db/queries/payroll";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { periodBounds } from "@/lib/payroll-constants";
import { requireAnyPermission, requirePermission } from "@/lib/permissions";
import { payrollPeriodWriteSchema } from "@/lib/validators/payroll";
import { rebuildPayrollPreview } from "@/services/payroll/preview";

function revalidatePayroll(periodId?: string) {
  revalidatePath("/payroll/periods");
  revalidatePath("/payroll/payslips");
  revalidatePath("/payroll/my-payslips");
  revalidatePath("/payroll/reports");
  if (periodId) {
    revalidatePath(`/payroll/periods/${periodId}`);
  }
}

export async function createPayrollPeriodAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("payroll.manage");
    const parsed = payrollPeriodWriteSchema.safeParse({
      year: formData.get("year"),
      month: formData.get("month"),
      notes: formData.get("notes") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid payroll period.");
    }
    const bounds = periodBounds(parsed.data.year, parsed.data.month);
    const [existing] = await db
      .select({ id: payrollPeriods.id })
      .from(payrollPeriods)
      .where(
        and(
          eq(payrollPeriods.year, parsed.data.year),
          eq(payrollPeriods.month, parsed.data.month),
        ),
      )
      .limit(1);
    if (existing) {
      return fail("A payroll period already exists for this month.");
    }
    const [created] = await db
      .insert(payrollPeriods)
      .values({
        year: parsed.data.year,
        month: parsed.data.month,
        startDate: bounds.start,
        endDate: bounds.end,
        notes: parsed.data.notes,
        status: "DRAFT",
      })
      .returning({ id: payrollPeriods.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "payroll.period_created",
      entityType: "payroll_period",
      entityId: created.id,
    });
    revalidatePayroll(created.id);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create payroll period.");
  }
}

export async function previewPayrollPeriodAction(
  formData: FormData,
): Promise<ActionResult<{ employeeCount: number }>> {
  try {
    const actor = await requirePermission("payroll.manage");
    const periodId = String(formData.get("periodId") ?? "");
    const period = await getPayrollPeriod(periodId);
    if (!period) {
      return fail("Payroll period not found.");
    }
    if (!["DRAFT", "PREVIEW", "REVERSED"].includes(period.status)) {
      return fail("Preview is available only before approval.");
    }
    const result = await rebuildPayrollPreview(period);
    if (result.employeeCount === 0) {
      return fail("Assign compensation before previewing payroll.");
    }
    await writeAuditLog({
      actorId: actor.id,
      action: "payroll.previewed",
      entityType: "payroll_period",
      entityId: period.id,
      afterData: result,
    });
    revalidatePayroll(period.id);
    return ok({ employeeCount: result.employeeCount });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to preview payroll.");
  }
}

export async function submitPayrollPeriodAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("payroll.manage");
    const periodId = String(formData.get("periodId") ?? "");
    const period = await getPayrollPeriod(periodId);
    if (!period || period.status !== "PREVIEW") {
      return fail("Preview payroll before submitting it for approval.");
    }
    await db
      .update(payrollPeriods)
      .set({ status: "PENDING_APPROVAL", updatedAt: new Date() })
      .where(eq(payrollPeriods.id, period.id));
    await writeAuditLog({
      actorId: actor.id,
      action: "payroll.submitted",
      entityType: "payroll_period",
      entityId: period.id,
    });
    revalidatePayroll(period.id);
    return ok({ id: period.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to submit payroll.");
  }
}

export async function approvePayrollPeriodAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAnyPermission(["payroll.approve", "payroll.manage"]);
    const periodId = String(formData.get("periodId") ?? "");
    const period = await getPayrollPeriod(periodId);
    if (!period || period.status !== "PENDING_APPROVAL") {
      return fail("Only a submitted payroll period can be approved.");
    }
    await db
      .update(payrollPeriods)
      .set({
        status: "APPROVED",
        approvedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(payrollPeriods.id, period.id));
    await writeAuditLog({
      actorId: actor.id,
      action: "payroll.approved",
      entityType: "payroll_period",
      entityId: period.id,
    });
    revalidatePayroll(period.id);
    return ok({ id: period.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to approve payroll.");
  }
}

export async function lockPayrollPeriodAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("payroll.manage");
    const periodId = String(formData.get("periodId") ?? "");
    const period = await getPayrollPeriod(periodId);
    if (!period || period.status !== "APPROVED") {
      return fail("Approve payroll before locking it.");
    }
    const items = await listPayrollItems(period.id);
    if (items.length === 0) {
      return fail("Preview payroll before locking it.");
    }

    await db.transaction(async (tx) => {
      await tx
        .update(payrollPeriods)
        .set({
          status: "LOCKED",
          lockedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(payrollPeriods.id, period.id));

      for (const item of items) {
        const lines = await listPayrollItemLines(item.id);
        const [payslip] = await tx
          .insert(payslips)
          .values({
            periodId: period.id,
            itemId: item.id,
            employeeId: item.employeeId,
            status: "ISSUED",
            grossAmount: item.grossAmount,
            deductionAmount: item.deductionAmount,
            reimbursementAmount: item.reimbursementAmount,
            netAmount: item.netAmount,
            lopDays: item.lopDays,
          })
          .returning({ id: payslips.id });
        if (lines.length > 0) {
          await tx.insert(payslipLines).values(
            lines.map((line) => ({
              payslipId: payslip.id,
              code: line.code,
              name: line.name,
              kind: line.kind,
              amount: line.amount,
              sortOrder: line.sortOrder,
            })),
          );
        }
        await tx
          .update(expenseClaims)
          .set({
            status: "REIMBURSED",
            payrollPeriodId: period.id,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(expenseClaims.employeeId, item.employeeId),
              eq(expenseClaims.status, "APPROVED"),
              isNull(expenseClaims.payrollPeriodId),
            ),
          );
      }
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "payroll.locked",
      entityType: "payroll_period",
      entityId: period.id,
    });
    revalidatePayroll(period.id);
    revalidatePath("/payroll/expenses");
    revalidatePath("/payroll/my-expenses");
    return ok({ id: period.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to lock payroll.");
  }
}

export async function reversePayrollPeriodAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("payroll.manage");
    const periodId = String(formData.get("periodId") ?? "");
    const period = await getPayrollPeriod(periodId);
    if (!period || period.status !== "LOCKED") {
      return fail("Only a locked payroll period can be reversed.");
    }

    await db.transaction(async (tx) => {
      await tx
        .update(payslips)
        .set({ status: "VOID", voidedAt: new Date() })
        .where(and(eq(payslips.periodId, period.id), eq(payslips.status, "ISSUED")));
      await tx
        .update(expenseClaims)
        .set({
          status: "APPROVED",
          payrollPeriodId: null,
          updatedAt: new Date(),
        })
        .where(eq(expenseClaims.payrollPeriodId, period.id));
      await tx
        .update(payrollPeriods)
        .set({
          status: "REVERSED",
          reversedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(payrollPeriods.id, period.id));
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "payroll.reversed",
      entityType: "payroll_period",
      entityId: period.id,
    });
    revalidatePayroll(period.id);
    revalidatePath("/payroll/expenses");
    return ok({ id: period.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to reverse payroll.");
  }
}
