"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { interviewFeedback, interviews } from "@/db/schema";
import { getEmployeeByUserId, getEmployeeRecord } from "@/db/queries/employees";
import { getApplication, getInterview } from "@/db/queries/hiring";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { notificationDedupeKey, writeNotification } from "@/lib/notifications";
import { hasPermission, requireAnyPermission, requirePermission } from "@/lib/permissions";
import {
  interviewFeedbackSchema,
  interviewWriteSchema,
} from "@/lib/validators/hiring";

function revalidateHiring() {
  revalidatePath("/hiring/interviews");
  revalidatePath("/hiring/candidates");
}

export async function scheduleInterviewAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("hiring.manage");
    const parsed = interviewWriteSchema.safeParse({
      applicationId: formData.get("applicationId"),
      interviewerEmployeeId: formData.get("interviewerEmployeeId"),
      scheduledAt: formData.get("scheduledAt"),
      mode: formData.get("mode"),
      location: formData.get("location") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid interview.");
    }

    const application = await getApplication(parsed.data.applicationId);
    if (!application) {
      return fail("Application not found.");
    }
    if (!["SCREENING", "INTERVIEW", "APPLIED"].includes(application.stage)) {
      return fail("Schedule interviews while the candidate is in screening or interview.");
    }

    const scheduledAt = new Date(parsed.data.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime())) {
      return fail("Enter a valid interview time.");
    }

    const [created] = await db
      .insert(interviews)
      .values({
        applicationId: parsed.data.applicationId,
        interviewerEmployeeId: parsed.data.interviewerEmployeeId,
        scheduledAt,
        mode: parsed.data.mode,
        location: parsed.data.location,
        status: "SCHEDULED",
      })
      .returning({ id: interviews.id });

    if (application.stage !== "INTERVIEW") {
      const { candidateApplications, applicationEvents } = await import("@/db/schema");
      await db
        .update(candidateApplications)
        .set({ stage: "INTERVIEW", updatedAt: new Date() })
        .where(eq(candidateApplications.id, application.id));
      await db.insert(applicationEvents).values({
        applicationId: application.id,
        fromStage: application.stage,
        toStage: "INTERVIEW",
        notes: "Interview scheduled",
        actorId: actor.id,
      });
    }

    const interviewer = await getEmployeeRecord(parsed.data.interviewerEmployeeId);
    if (interviewer) {
      await writeNotification({
        userId: interviewer.userId,
        type: "hiring.interview_scheduled",
        title: "Interview scheduled",
        message: "You have an interview to complete.",
        entityType: "interview",
        entityId: created.id,
        dedupeKey: notificationDedupeKey("hiring.interview_scheduled", created.id),
      });
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "hiring.interview_scheduled",
      entityType: "interview",
      entityId: created.id,
    });
    revalidateHiring();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to schedule interview.");
  }
}

export async function submitInterviewFeedbackAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAnyPermission(["hiring.manage", "hiring.interview"]);
    const parsed = interviewFeedbackSchema.safeParse({
      interviewId: formData.get("interviewId"),
      recommendation: formData.get("recommendation"),
      rating: formData.get("rating"),
      comments: formData.get("comments") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid interview feedback.");
    }

    const interview = await getInterview(parsed.data.interviewId);
    if (!interview) {
      return fail("Interview not found.");
    }
    if (interview.status === "CANCELLED") {
      return fail("This interview was cancelled.");
    }

    const viewer = await getEmployeeByUserId(actor.id);
    if (
      !hasPermission(actor, "hiring.manage") &&
      viewer?.id !== interview.interviewerEmployeeId
    ) {
      return fail("Only the assigned interviewer can submit this feedback.");
    }

    await db.insert(interviewFeedback).values({
      interviewId: interview.id,
      recommendation: parsed.data.recommendation,
      rating: parsed.data.rating,
      comments: parsed.data.comments,
      submittedByEmployeeId: viewer?.id ?? null,
    });
    await db
      .update(interviews)
      .set({ status: "COMPLETED", updatedAt: new Date() })
      .where(eq(interviews.id, interview.id));

    await writeAuditLog({
      actorId: actor.id,
      action: "hiring.interview_feedback",
      entityType: "interview",
      entityId: interview.id,
    });
    revalidateHiring();
    return ok({ id: interview.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to save interview feedback.");
  }
}
