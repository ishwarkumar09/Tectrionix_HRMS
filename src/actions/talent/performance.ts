"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  performanceCycles,
  performanceResponses,
  performanceReviewers,
  performanceReviews,
  reviewTemplateQuestions,
  reviewTemplates,
} from "@/db/schema";
import {
  getPerformanceCycle,
  getPerformanceReview,
  getReviewTemplate,
  listEligibleReviewEmployees,
  listReviewReviewers,
  listTemplateQuestions,
} from "@/db/queries/talent";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { nextReviewStatus } from "@/lib/talent-constants";
import { notificationDedupeKey, writeNotifications } from "@/lib/notifications";
import { hasPermission, requireAnyPermission, requirePermission } from "@/lib/permissions";
import {
  performanceCycleWriteSchema,
  reviewNarrativeSchema,
  reviewQuestionWriteSchema,
  reviewResponseWriteSchema,
  reviewTemplateWriteSchema,
  reviewerAssignSchema,
} from "@/lib/validators/talent";

function revalidatePerformance(reviewId?: string, cycleId?: string) {
  revalidatePath("/talent/my-reviews");
  revalidatePath("/talent/reviews");
  revalidatePath("/talent/cycles");
  revalidatePath("/talent/templates");
  revalidatePath("/talent/reports");
  if (reviewId) {
    revalidatePath(`/talent/reviews/${reviewId}`);
  }
  if (cycleId) {
    revalidatePath(`/talent/cycles/${cycleId}`);
  }
}

function checkbox(formData: FormData, name: string) {
  return formData.get(name) === "on" || formData.get(name) === "true";
}

export async function createReviewTemplateAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("performance.manage");
    const parsed = reviewTemplateWriteSchema.safeParse({
      name: formData.get("name"),
      description: formData.get("description") ?? "",
      ratingScaleMax: formData.get("ratingScaleMax") ?? 5,
      includeSelf: checkbox(formData, "includeSelf"),
      includeManager: checkbox(formData, "includeManager"),
      includePeer: checkbox(formData, "includePeer"),
      includeUpward: checkbox(formData, "includeUpward"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid template.");
    }
    const [created] = await db
      .insert(reviewTemplates)
      .values(parsed.data)
      .returning({ id: reviewTemplates.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "performance.template_created",
      entityType: "review_template",
      entityId: created.id,
    });
    revalidatePerformance();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create template.");
  }
}

export async function createReviewQuestionAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("performance.manage");
    const parsed = reviewQuestionWriteSchema.safeParse({
      templateId: formData.get("templateId"),
      prompt: formData.get("prompt"),
      kind: formData.get("kind"),
      sortOrder: formData.get("sortOrder") ?? 1,
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid question.");
    }
    const template = await getReviewTemplate(parsed.data.templateId);
    if (!template) {
      return fail("Review template not found.");
    }
    const [created] = await db
      .insert(reviewTemplateQuestions)
      .values(parsed.data)
      .returning({ id: reviewTemplateQuestions.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "performance.question_created",
      entityType: "review_template_question",
      entityId: created.id,
    });
    revalidatePerformance();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to add question.");
  }
}

export async function createPerformanceCycleAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("performance.manage");
    const parsed = performanceCycleWriteSchema.safeParse({
      name: formData.get("name"),
      kind: formData.get("kind"),
      templateId: formData.get("templateId"),
      startDate: formData.get("startDate"),
      endDate: formData.get("endDate"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid cycle.");
    }
    const template = await getReviewTemplate(parsed.data.templateId);
    if (!template) {
      return fail("Review template not found.");
    }
    const [created] = await db
      .insert(performanceCycles)
      .values({ ...parsed.data, status: "DRAFT" })
      .returning({ id: performanceCycles.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "performance.cycle_created",
      entityType: "performance_cycle",
      entityId: created.id,
    });
    revalidatePerformance(undefined, created.id);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create cycle.");
  }
}

export async function openPerformanceCycleAction(
  cycleId: string,
): Promise<ActionResult<{ created: number }>> {
  try {
    const actor = await requirePermission("performance.manage");
    const cycle = await getPerformanceCycle(cycleId);
    if (!cycle) {
      return fail("Performance cycle not found.");
    }
    if (cycle.status !== "DRAFT") {
      return fail("Only a draft cycle can be opened.");
    }
    const template = await getReviewTemplate(cycle.templateId);
    if (!template) {
      return fail("Review template not found.");
    }
    const questions = await listTemplateQuestions(template.id);
    if (questions.length === 0) {
      return fail("Add at least one template question before opening the cycle.");
    }
    const eligible = await listEligibleReviewEmployees();
    const initialStatus = template.includeSelf
      ? "SELF_REVIEW"
      : template.includeManager
        ? "MANAGER_REVIEW"
        : "HR_REVIEW";
    let created = 0;
    const notices = [];
    for (const employee of eligible) {
      const [review] = await db
        .insert(performanceReviews)
        .values({
          cycleId: cycle.id,
          employeeId: employee.id,
          managerId: employee.managerId,
          status: initialStatus,
        })
        .onConflictDoNothing()
        .returning({ id: performanceReviews.id });
      if (!review) {
        continue;
      }
      created += 1;
      if (employee.userId) {
        notices.push({
          userId: employee.userId,
          type: "performance.review_opened",
          title: "Performance review opened",
          message: `${cycle.name} is ready for your review.`,
          entityType: "performance_review",
          entityId: review.id,
          dedupeKey: notificationDedupeKey("performance.review_opened", review.id),
        });
      }
    }
    await db
      .update(performanceCycles)
      .set({ status: "OPEN", openedAt: new Date(), updatedAt: new Date() })
      .where(eq(performanceCycles.id, cycle.id));
    await writeNotifications(notices);
    await writeAuditLog({
      actorId: actor.id,
      action: "performance.cycle_opened",
      entityType: "performance_cycle",
      entityId: cycle.id,
      afterData: { created },
    });
    revalidatePerformance(undefined, cycle.id);
    return ok({ created });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to open cycle.");
  }
}

export async function closePerformanceCycleAction(
  cycleId: string,
): Promise<ActionResult> {
  try {
    const actor = await requirePermission("performance.manage");
    const cycle = await getPerformanceCycle(cycleId);
    if (!cycle) {
      return fail("Performance cycle not found.");
    }
    if (cycle.status !== "OPEN") {
      return fail("Only an open cycle can be closed.");
    }
    await db
      .update(performanceCycles)
      .set({ status: "CLOSED", closedAt: new Date(), updatedAt: new Date() })
      .where(eq(performanceCycles.id, cycle.id));
    await writeAuditLog({
      actorId: actor.id,
      action: "performance.cycle_closed",
      entityType: "performance_cycle",
      entityId: cycle.id,
    });
    revalidatePerformance(undefined, cycle.id);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to close cycle.");
  }
}

export async function assignReviewerAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAnyPermission(["performance.manage", "performance.review"]);
    const parsed = reviewerAssignSchema.safeParse({
      reviewId: formData.get("reviewId"),
      reviewerEmployeeId: formData.get("reviewerEmployeeId"),
      kind: formData.get("kind"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid reviewer.");
    }
    const review = await getPerformanceReview(parsed.data.reviewId);
    if (!review) {
      return fail("Performance review not found.");
    }
    if (review.status === "FINALIZED") {
      return fail("Finalized reviews cannot take additional reviewers.");
    }
    const viewer = await getEmployeeByUserId(actor.id);
    if (
      !hasPermission(actor, "performance.manage") &&
      review.managerId !== viewer?.id
    ) {
      return fail("Only the assigned manager or HR can add reviewers.");
    }
    const [created] = await db
      .insert(performanceReviewers)
      .values({
        reviewId: parsed.data.reviewId,
        reviewerEmployeeId: parsed.data.reviewerEmployeeId,
        kind: parsed.data.kind,
      })
      .returning({ id: performanceReviewers.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "performance.reviewer_assigned",
      entityType: "performance_reviewer",
      entityId: created.id,
    });
    revalidatePerformance(review.id);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to assign reviewer.");
  }
}

async function reviewerRoleFor(
  actorId: string,
  review: NonNullable<Awaited<ReturnType<typeof getPerformanceReview>>>,
) {
  const viewer = await getEmployeeByUserId(actorId);
  if (!viewer) {
    return null;
  }
  if (review.employeeId === viewer.id) {
    return { employeeId: viewer.id, role: "SELF" as const };
  }
  if (review.managerId === viewer.id) {
    return { employeeId: viewer.id, role: "MANAGER" as const };
  }
  const reviewers = await listReviewReviewers(review.id);
  const assigned = reviewers.find((row) => row.reviewerEmployeeId === viewer.id);
  if (assigned) {
    return { employeeId: viewer.id, role: assigned.kind as "PEER" | "UPWARD" | "PROJECT" };
  }
  return null;
}

export async function saveReviewResponsesAction(
  formData: FormData,
): Promise<ActionResult> {
  try {
    const actor = await requireAnyPermission([
      "performance.read_self",
      "performance.review",
      "performance.manage",
    ]);
    const reviewId = String(formData.get("reviewId") ?? "");
    const review = await getPerformanceReview(reviewId);
    if (!review) {
      return fail("Performance review not found.");
    }
    if (review.status === "FINALIZED") {
      return fail("This review is already finalized.");
    }
    const actorRole = await reviewerRoleFor(actor.id, review);
    if (!actorRole && !hasPermission(actor, "performance.manage")) {
      return fail("You are not a reviewer for this record.");
    }
    const role = actorRole?.role ?? "HR";
    const reviewerEmployeeId = actorRole?.employeeId;
    if (!reviewerEmployeeId) {
      return fail("A linked employee record is required to submit review answers.");
    }
    const questions = await listTemplateQuestions(review.templateId);
    for (const question of questions) {
      const parsed = reviewResponseWriteSchema.safeParse({
        reviewId,
        questionId: question.id,
        rating: String(formData.get(`rating-${question.id}`) ?? ""),
        comment: String(formData.get(`comment-${question.id}`) ?? ""),
      });
      if (!parsed.success) {
        return fail(parsed.error.issues[0]?.message ?? "Invalid review answer.");
      }
      await db
        .insert(performanceResponses)
        .values({
          reviewId,
          reviewerEmployeeId,
          reviewerRole: role,
          questionId: question.id,
          rating: parsed.data.rating,
          comment: parsed.data.comment,
        })
        .onConflictDoUpdate({
          target: [
            performanceResponses.reviewId,
            performanceResponses.reviewerEmployeeId,
            performanceResponses.questionId,
          ],
          set: {
            rating: parsed.data.rating,
            comment: parsed.data.comment,
            reviewerRole: role,
          },
        });
    }
    revalidatePerformance(review.id);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to save answers.");
  }
}

export async function submitReviewStageAction(
  formData: FormData,
): Promise<ActionResult> {
  try {
    const actor = await requireAnyPermission([
      "performance.read_self",
      "performance.review",
      "performance.manage",
    ]);
    const narrative = reviewNarrativeSchema.safeParse({
      reviewId: formData.get("reviewId"),
      strengths: formData.get("strengths") ?? "",
      improvements: formData.get("improvements") ?? "",
      achievements: formData.get("achievements") ?? "",
      developmentNotes: formData.get("developmentNotes") ?? "",
      managerFeedback: formData.get("managerFeedback") ?? "",
      employeeComments: formData.get("employeeComments") ?? "",
      hrNotes: formData.get("hrNotes") ?? "",
      overallRating: String(formData.get("overallRating") ?? ""),
    });
    if (!narrative.success) {
      return fail(narrative.error.issues[0]?.message ?? "Invalid review notes.");
    }
    const review = await getPerformanceReview(narrative.data.reviewId);
    if (!review) {
      return fail("Performance review not found.");
    }
    const cycle = await getPerformanceCycle(review.cycleId);
    const template = cycle ? await getReviewTemplate(cycle.templateId) : null;
    if (!cycle || !template) {
      return fail("Review cycle is missing.");
    }
    if (cycle.status !== "OPEN") {
      return fail("This cycle is not open.");
    }
    const actorRole = await reviewerRoleFor(actor.id, review);
    const reviewers = await listReviewReviewers(review.id);
    const pendingAdditional = reviewers.filter((row) => row.status === "PENDING").length;

    if (review.status === "SELF_REVIEW") {
      if (actorRole?.role !== "SELF") {
        return fail("Only the employee can submit the self-review.");
      }
      await db
        .update(performanceReviews)
        .set({
          employeeComments: narrative.data.employeeComments,
          achievements: narrative.data.achievements,
          status: nextReviewStatus({
            current: "SELF_REVIEW",
            includeSelf: template.includeSelf,
            includeManager: template.includeManager,
            pendingAdditional,
          }),
          updatedAt: new Date(),
        })
        .where(eq(performanceReviews.id, review.id));
    } else if (review.status === "MANAGER_REVIEW") {
      if (actorRole?.role !== "MANAGER" && !hasPermission(actor, "performance.manage")) {
        return fail("Only the manager can submit this stage.");
      }
      await db
        .update(performanceReviews)
        .set({
          strengths: narrative.data.strengths,
          improvements: narrative.data.improvements,
          developmentNotes: narrative.data.developmentNotes,
          managerFeedback: narrative.data.managerFeedback,
          overallRating: narrative.data.overallRating,
          status: nextReviewStatus({
            current: "MANAGER_REVIEW",
            includeSelf: template.includeSelf,
            includeManager: template.includeManager,
            pendingAdditional,
          }),
          updatedAt: new Date(),
        })
        .where(eq(performanceReviews.id, review.id));
    } else if (review.status === "ADDITIONAL_REVIEW") {
      if (!actorRole || !["PEER", "UPWARD", "PROJECT"].includes(actorRole.role)) {
        return fail("Only an assigned additional reviewer can submit this stage.");
      }
      await db
        .update(performanceReviewers)
        .set({ status: "SUBMITTED", submittedAt: new Date() })
        .where(
          and(
            eq(performanceReviewers.reviewId, review.id),
            eq(performanceReviewers.reviewerEmployeeId, actorRole.employeeId),
          ),
        );
      const remaining = pendingAdditional - 1;
      await db
        .update(performanceReviews)
        .set({
          status: nextReviewStatus({
            current: "ADDITIONAL_REVIEW",
            includeSelf: template.includeSelf,
            includeManager: template.includeManager,
            pendingAdditional: remaining,
          }),
          updatedAt: new Date(),
        })
        .where(eq(performanceReviews.id, review.id));
    } else if (review.status === "HR_REVIEW") {
      await requirePermission("performance.manage");
      if (!narrative.data.overallRating) {
        return fail("Set an overall rating before finalizing.");
      }
      await db
        .update(performanceReviews)
        .set({
          strengths: narrative.data.strengths ?? review.strengths,
          improvements: narrative.data.improvements ?? review.improvements,
          developmentNotes: narrative.data.developmentNotes ?? review.developmentNotes,
          managerFeedback: narrative.data.managerFeedback ?? review.managerFeedback,
          hrNotes: narrative.data.hrNotes,
          overallRating: narrative.data.overallRating,
          status: "FINALIZED",
          finalizedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(performanceReviews.id, review.id));
    } else {
      return fail("This review is already finalized.");
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "performance.review_submitted",
      entityType: "performance_review",
      entityId: review.id,
      afterData: { from: review.status },
    });
    revalidatePerformance(review.id, review.cycleId);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to submit review.");
  }
}
