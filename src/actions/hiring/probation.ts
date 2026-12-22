"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { employees, probationReviews } from "@/db/schema";
import { getEmployeeByUserId, getEmployeeRecord } from "@/db/queries/employees";
import { getProbationReview } from "@/db/queries/hiring";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { hasPermission, requireAnyPermission, requirePermission } from "@/lib/permissions";
import { writeEmploymentHistory } from "@/services/employees/history";
import {
  probationReviewDecisionSchema,
  probationReviewSchema,
} from "@/lib/validators/hiring";

function revalidateProbation(employeeId?: string) {
  revalidatePath("/people/probation");
  if (employeeId) {
    revalidatePath(`/people/employees/${employeeId}`);
  }
}

export async function submitProbationReviewAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAnyPermission(["lifecycle.manage", "lifecycle.approve"]);
    const parsed = probationReviewSchema.safeParse({
      employeeId: formData.get("employeeId"),
      reviewDate: formData.get("reviewDate"),
      recommendation: formData.get("recommendation"),
      extendTo: formData.get("extendTo") ?? "",
      notes: formData.get("notes") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid probation review.");
    }
    if (parsed.data.recommendation === "EXTEND" && !parsed.data.extendTo) {
      return fail("Choose the extended probation end date.");
    }

    const employee = await getEmployeeRecord(parsed.data.employeeId);
    if (!employee) {
      return fail("Employee not found.");
    }
    if (employee.confirmationDate) {
      return fail("This employee is already confirmed.");
    }

    const viewer = await getEmployeeByUserId(actor.id);
    if (
      !hasPermission(actor, "lifecycle.manage") &&
      viewer?.id !== employee.managerId
    ) {
      return fail("Only the reporting manager or HR can submit this review.");
    }

    const [created] = await db
      .insert(probationReviews)
      .values({
        employeeId: employee.id,
        reviewDate: parsed.data.reviewDate,
        recommendation: parsed.data.recommendation,
        extendTo: parsed.data.extendTo,
        notes: parsed.data.notes,
        status: "SUBMITTED",
        submittedByEmployeeId: viewer?.id ?? null,
      })
      .returning({ id: probationReviews.id });

    await writeAuditLog({
      actorId: actor.id,
      action: "probation.review_submitted",
      entityType: "probation_review",
      entityId: created.id,
    });
    revalidateProbation(employee.id);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to submit probation review.");
  }
}

export async function decideProbationReviewAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("lifecycle.manage");
    const parsed = probationReviewDecisionSchema.safeParse({
      reviewId: formData.get("reviewId"),
      decision: formData.get("decision"),
      reviewNote: formData.get("reviewNote") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid probation decision.");
    }

    const review = await getProbationReview(parsed.data.reviewId);
    if (!review) {
      return fail("Probation review not found.");
    }
    if (review.status !== "SUBMITTED") {
      return fail("This review has already been decided.");
    }

    const employee = await getEmployeeRecord(review.employeeId);
    if (!employee) {
      return fail("Employee not found.");
    }

    await db.transaction(async (tx) => {
      await tx
        .update(probationReviews)
        .set({
          status: parsed.data.decision,
          reviewedByUserId: actor.id,
          reviewNote: parsed.data.reviewNote,
          updatedAt: new Date(),
        })
        .where(eq(probationReviews.id, review.id));

      if (parsed.data.decision !== "APPROVED") {
        return;
      }

      if (review.recommendation === "CONFIRM") {
        await tx
          .update(employees)
          .set({
            confirmationDate: review.reviewDate,
            updatedAt: new Date(),
          })
          .where(eq(employees.id, employee.id));
        await writeEmploymentHistory(tx, {
          employeeId: employee.id,
          actorId: actor.id,
          effectiveDate: review.reviewDate,
          changes: [
            {
              eventType: "CONFIRMATION",
              fromValue: employee.probationEndDate,
              toValue: review.reviewDate,
              notes: parsed.data.reviewNote,
            },
          ],
        });
      }

      if (review.recommendation === "EXTEND" && review.extendTo) {
        await tx
          .update(employees)
          .set({
            probationEndDate: review.extendTo,
            updatedAt: new Date(),
          })
          .where(eq(employees.id, employee.id));
        await writeEmploymentHistory(tx, {
          employeeId: employee.id,
          actorId: actor.id,
          effectiveDate: review.reviewDate,
          changes: [
            {
              eventType: "PROBATION",
              fromValue: employee.probationEndDate,
              toValue: review.extendTo,
              notes: parsed.data.reviewNote ?? "Probation extended",
            },
          ],
        });
      }
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "probation.review_decided",
      entityType: "probation_review",
      entityId: review.id,
      afterData: { decision: parsed.data.decision, recommendation: review.recommendation },
    });
    revalidateProbation(employee.id);
    return ok({ id: review.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to decide probation review.");
  }
}
