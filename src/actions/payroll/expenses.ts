"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { expenseClaimItems, expenseClaims, travelRequests } from "@/db/schema";
import { getEmployeeByUserId, getEmployeeRecord, listManagerLinks } from "@/db/queries/employees";
import { getExpenseClaim, getTravelRequest } from "@/db/queries/payroll";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import {
  isAllowedDocumentMime,
  MAX_DOCUMENT_BYTES,
  saveFinanceFile,
} from "@/lib/document-storage";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { hasPermission, requireAnyPermission, requirePermission } from "@/lib/permissions";
import {
  expenseClaimWriteSchema,
  expenseReviewSchema,
  travelRequestWriteSchema,
  travelReviewSchema,
} from "@/lib/validators/payroll";

function revalidateExpenses() {
  revalidatePath("/payroll/expenses");
  revalidatePath("/payroll/my-expenses");
  revalidatePath("/payroll/travel");
  revalidatePath("/payroll/my-travel");
}

async function canReviewEmployee(actorId: string, permissions: readonly string[], employeeId: string) {
  if (hasPermission({ permissions }, "expenses.manage")) {
    return true;
  }
  const viewer = await getEmployeeByUserId(actorId);
  const links = await listManagerLinks();
  const visible = visibleEmployeeIds({ permissions }, viewer?.id ?? null, links);
  return Boolean(visible?.has(employeeId));
}

export async function submitExpenseClaimAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("expenses.apply");
    const employee = await getEmployeeByUserId(actor.id);
    if (!employee) {
      return fail("This account is not linked to an employee.");
    }
    const parsed = expenseClaimWriteSchema.safeParse({
      title: formData.get("title"),
      incurredOn: formData.get("incurredOn"),
      categoryId: formData.get("categoryId"),
      description: formData.get("description"),
      amount: formData.get("amount"),
      notes: formData.get("notes") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid expense claim.");
    }

    let receiptStorageKey: string | null = null;
    let receiptFileName: string | null = null;
    let receiptMimeType: string | null = null;
    const receipt = formData.get("receipt");
    if (receipt instanceof File && receipt.size > 0) {
      if (receipt.size > MAX_DOCUMENT_BYTES) {
        return fail("Receipt must be 10 MB or smaller.");
      }
      if (!isAllowedDocumentMime(receipt.type)) {
        return fail("Upload a PDF or image receipt.");
      }
      receiptStorageKey = await saveFinanceFile({
        ownerId: employee.id,
        fileName: receipt.name,
        bytes: Buffer.from(await receipt.arrayBuffer()),
      });
      receiptFileName = receipt.name;
      receiptMimeType = receipt.type;
    }

    const [created] = await db
      .insert(expenseClaims)
      .values({
        employeeId: employee.id,
        title: parsed.data.title,
        incurredOn: parsed.data.incurredOn,
        notes: parsed.data.notes,
        totalAmount: parsed.data.amount,
        status: "SUBMITTED",
        receiptStorageKey,
        receiptFileName,
        receiptMimeType,
      })
      .returning({ id: expenseClaims.id });

    await db.insert(expenseClaimItems).values({
      claimId: created.id,
      categoryId: parsed.data.categoryId,
      description: parsed.data.description,
      amount: parsed.data.amount,
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "expenses.submitted",
      entityType: "expense_claim",
      entityId: created.id,
    });
    revalidateExpenses();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to submit expense.");
  }
}

export async function reviewExpenseClaimAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAnyPermission(["expenses.approve", "expenses.manage"]);
    const parsed = expenseReviewSchema.safeParse({
      claimId: formData.get("claimId"),
      decision: formData.get("decision"),
      reviewNote: formData.get("reviewNote") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid expense review.");
    }
    const claim = await getExpenseClaim(parsed.data.claimId);
    if (!claim || claim.status !== "SUBMITTED") {
      return fail("Only a submitted claim can be reviewed.");
    }
    if (!(await canReviewEmployee(actor.id, actor.permissions, claim.employeeId))) {
      return fail("You cannot review this expense claim.");
    }
    await db
      .update(expenseClaims)
      .set({
        status: parsed.data.decision,
        reviewedByUserId: actor.id,
        reviewNote: parsed.data.reviewNote,
        updatedAt: new Date(),
      })
      .where(eq(expenseClaims.id, claim.id));
    await writeAuditLog({
      actorId: actor.id,
      action: "expenses.reviewed",
      entityType: "expense_claim",
      entityId: claim.id,
      afterData: { status: parsed.data.decision },
    });
    revalidateExpenses();
    return ok({ id: claim.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to review expense.");
  }
}

export async function submitTravelRequestAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("expenses.apply");
    const employee = await getEmployeeByUserId(actor.id);
    if (!employee) {
      return fail("This account is not linked to an employee.");
    }
    const parsed = travelRequestWriteSchema.safeParse({
      destination: formData.get("destination"),
      purpose: formData.get("purpose"),
      startDate: formData.get("startDate"),
      endDate: formData.get("endDate"),
      estimatedAmount: formData.get("estimatedAmount"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid travel request.");
    }
    const [created] = await db
      .insert(travelRequests)
      .values({
        employeeId: employee.id,
        ...parsed.data,
        status: "SUBMITTED",
      })
      .returning({ id: travelRequests.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "travel.submitted",
      entityType: "travel_request",
      entityId: created.id,
    });
    revalidateExpenses();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to submit travel request.");
  }
}

export async function reviewTravelRequestAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAnyPermission(["expenses.approve", "expenses.manage"]);
    const parsed = travelReviewSchema.safeParse({
      requestId: formData.get("requestId"),
      decision: formData.get("decision"),
      reviewNote: formData.get("reviewNote") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid travel review.");
    }
    const request = await getTravelRequest(parsed.data.requestId);
    if (!request || request.status !== "SUBMITTED") {
      return fail("Only a submitted travel request can be reviewed.");
    }
    const employee = await getEmployeeRecord(request.employeeId);
    if (!employee) {
      return fail("Employee not found.");
    }
    if (!(await canReviewEmployee(actor.id, actor.permissions, request.employeeId))) {
      return fail("You cannot review this travel request.");
    }
    await db
      .update(travelRequests)
      .set({
        status: parsed.data.decision,
        reviewedByUserId: actor.id,
        reviewNote: parsed.data.reviewNote,
        updatedAt: new Date(),
      })
      .where(eq(travelRequests.id, request.id));
    await writeAuditLog({
      actorId: actor.id,
      action: "travel.reviewed",
      entityType: "travel_request",
      entityId: request.id,
    });
    revalidateExpenses();
    return ok({ id: request.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to review travel request.");
  }
}
