"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  announcements,
  pollOptions,
  polls,
  pollVotes,
  recognitions,
  suggestions,
  surveyAnswers,
  surveyCompletions,
  surveyQuestions,
  surveyResponses,
  surveys,
} from "@/db/schema";
import { getEmployeeByUserId, getEmployeeRecord } from "@/db/queries/employees";
import {
  getAnnouncement,
  getPollVote,
  getSurvey,
  getSurveyCompletion,
  listSurveyQuestions,
} from "@/db/queries/experience";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { notificationDedupeKey, writeNotification } from "@/lib/notifications";
import { requireAnyPermission, requirePermission } from "@/lib/permissions";
import {
  announcementWriteSchema,
  pollWriteSchema,
  recognitionWriteSchema,
  suggestionReviewSchema,
  suggestionWriteSchema,
  surveyQuestionWriteSchema,
  surveyWriteSchema,
} from "@/lib/validators/experience";

function revalidateExperience() {
  revalidatePath("/experience/surveys");
  revalidatePath("/experience/my-surveys");
  revalidatePath("/experience/recognition");
  revalidatePath("/experience/suggestions");
  revalidatePath("/experience/announcements");
  revalidatePath("/experience/polls");
  revalidatePath("/experience/reports");
}

export async function createSurveyAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("engagement.manage");
    const parsed = surveyWriteSchema.safeParse({
      title: formData.get("title"),
      description: formData.get("description") ?? "",
      kind: formData.get("kind"),
      isAnonymous: formData.get("isAnonymous") === "on",
      opensOn: formData.get("opensOn") ?? "",
      closesOn: formData.get("closesOn") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid survey.");
    }
    const [created] = await db
      .insert(surveys)
      .values({ ...parsed.data, createdByUserId: actor.id })
      .returning({ id: surveys.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "engagement.survey_created",
      entityType: "survey",
      entityId: created.id,
    });
    revalidateExperience();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create survey.");
  }
}

export async function createSurveyQuestionAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    await requirePermission("engagement.manage");
    const parsed = surveyQuestionWriteSchema.safeParse({
      surveyId: formData.get("surveyId"),
      prompt: formData.get("prompt"),
      kind: formData.get("kind"),
      options: formData.get("options") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid question.");
    }
    const existing = await listSurveyQuestions(parsed.data.surveyId);
    const [created] = await db
      .insert(surveyQuestions)
      .values({ ...parsed.data, sortOrder: existing.length + 1 })
      .returning({ id: surveyQuestions.id });
    revalidatePath(`/experience/surveys/${parsed.data.surveyId}`);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to add question.");
  }
}

export async function setSurveyStatusAction(
  surveyId: string,
  status: "OPEN" | "CLOSED",
): Promise<ActionResult> {
  try {
    const actor = await requirePermission("engagement.manage");
    const survey = await getSurvey(surveyId);
    if (!survey) {
      return fail("Survey not found.");
    }
    if (status === "OPEN") {
      const questions = await listSurveyQuestions(surveyId);
      if (questions.length === 0) {
        return fail("Add at least one question before opening the survey.");
      }
    }
    await db
      .update(surveys)
      .set({ status, updatedAt: new Date() })
      .where(eq(surveys.id, surveyId));
    await writeAuditLog({
      actorId: actor.id,
      action: status === "OPEN" ? "engagement.survey_opened" : "engagement.survey_closed",
      entityType: "survey",
      entityId: surveyId,
    });
    revalidateExperience();
    revalidatePath(`/experience/surveys/${surveyId}`);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update survey.");
  }
}

export async function submitSurveyAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requirePermission("engagement.respond");
    const surveyId = String(formData.get("surveyId") ?? "");
    const survey = await getSurvey(surveyId);
    if (!survey || survey.status !== "OPEN") {
      return fail("This survey is not open.");
    }
    const employee = await getEmployeeByUserId(actor.id);
    if (!employee) {
      return fail("A linked employee record is required.");
    }
    if (await getSurveyCompletion(surveyId, employee.id)) {
      return fail("You have already submitted this survey.");
    }
    const questions = await listSurveyQuestions(surveyId);
    const [response] = await db
      .insert(surveyResponses)
      .values({
        surveyId,
        employeeId: survey.isAnonymous ? null : employee.id,
      })
      .returning({ id: surveyResponses.id });
    for (const question of questions) {
      const ratingRaw = String(formData.get(`rating-${question.id}`) ?? "");
      const textValue = String(formData.get(`text-${question.id}`) ?? "").trim();
      const rating = ratingRaw ? Number(ratingRaw) : null;
      await db.insert(surveyAnswers).values({
        responseId: response.id,
        questionId: question.id,
        rating: Number.isFinite(rating) ? rating : null,
        textValue: textValue || null,
      });
    }
    await db.insert(surveyCompletions).values({
      surveyId,
      employeeId: employee.id,
    });
    revalidateExperience();
    revalidatePath(`/experience/surveys/${surveyId}`);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to submit survey.");
  }
}

export async function createSuggestionAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requirePermission("engagement.respond");
    const parsed = suggestionWriteSchema.safeParse({
      title: formData.get("title"),
      body: formData.get("body"),
      isAnonymous: formData.get("isAnonymous") === "on",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid suggestion.");
    }
    const employee = await getEmployeeByUserId(actor.id);
    await db.insert(suggestions).values({
      ...parsed.data,
      employeeId: parsed.data.isAnonymous ? null : employee?.id ?? null,
    });
    revalidateExperience();
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to submit suggestion.");
  }
}

export async function reviewSuggestionAction(formData: FormData): Promise<ActionResult> {
  try {
    await requirePermission("engagement.manage");
    const parsed = suggestionReviewSchema.safeParse({
      suggestionId: formData.get("suggestionId"),
      status: formData.get("status"),
      reviewNotes: formData.get("reviewNotes") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid review.");
    }
    await db
      .update(suggestions)
      .set({
        status: parsed.data.status,
        reviewNotes: parsed.data.reviewNotes,
        updatedAt: new Date(),
      })
      .where(eq(suggestions.id, parsed.data.suggestionId));
    revalidateExperience();
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to review suggestion.");
  }
}

export async function createRecognitionAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requirePermission("recognition.give");
    const parsed = recognitionWriteSchema.safeParse({
      toEmployeeId: formData.get("toEmployeeId"),
      badgeId: formData.get("badgeId") ?? "",
      message: formData.get("message"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid recognition.");
    }
    const from = await getEmployeeByUserId(actor.id);
    if (!from) {
      return fail("A linked employee record is required.");
    }
    if (from.id === parsed.data.toEmployeeId) {
      return fail("Choose a colleague to recognize.");
    }
    const [created] = await db
      .insert(recognitions)
      .values({
        fromEmployeeId: from.id,
        toEmployeeId: parsed.data.toEmployeeId,
        badgeId: parsed.data.badgeId,
        message: parsed.data.message,
      })
      .returning({ id: recognitions.id });
    const recipient = await getEmployeeRecord(parsed.data.toEmployeeId);
    if (recipient?.userId) {
      await writeNotification({
        userId: recipient.userId,
        type: "recognition.received",
        title: "You received recognition",
        message: parsed.data.message,
        entityType: "recognition",
        entityId: created.id,
        dedupeKey: notificationDedupeKey("recognition.received", created.id),
      });
    }
    revalidateExperience();
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to send recognition.");
  }
}

export async function createAnnouncementAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("announcements.manage");
    const parsed = announcementWriteSchema.safeParse({
      title: formData.get("title"),
      body: formData.get("body"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid announcement.");
    }
    const [created] = await db
      .insert(announcements)
      .values({ ...parsed.data, createdByUserId: actor.id })
      .returning({ id: announcements.id });
    revalidateExperience();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create announcement.");
  }
}

export async function archiveAnnouncementAction(announcementId: string): Promise<ActionResult> {
  try {
    await requirePermission("announcements.manage");
    await db
      .update(announcements)
      .set({ status: "ARCHIVED", updatedAt: new Date() })
      .where(eq(announcements.id, announcementId));
    revalidateExperience();
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to archive announcement.");
  }
}

export async function publishAnnouncementAction(announcementId: string): Promise<ActionResult> {
  try {
    const actor = await requirePermission("announcements.manage");
    const announcement = await getAnnouncement(announcementId);
    if (!announcement) {
      return fail("Announcement not found.");
    }
    await db
      .update(announcements)
      .set({ status: "PUBLISHED", publishedAt: new Date(), updatedAt: new Date() })
      .where(eq(announcements.id, announcementId));
    await writeAuditLog({
      actorId: actor.id,
      action: "announcements.published",
      entityType: "announcement",
      entityId: announcementId,
    });
    revalidateExperience();
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to publish announcement.");
  }
}

export async function createPollAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requirePermission("engagement.manage");
    const parsed = pollWriteSchema.safeParse({
      question: formData.get("question"),
      options: formData.get("options"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid poll.");
    }
    const labels = parsed.data.options
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (labels.length < 2) {
      return fail("Enter at least two options, one per line.");
    }
    const [created] = await db
      .insert(polls)
      .values({ question: parsed.data.question, createdByUserId: actor.id })
      .returning({ id: polls.id });
    await db.insert(pollOptions).values(
      labels.map((label, index) => ({
        pollId: created.id,
        label,
        sortOrder: index + 1,
      })),
    );
    revalidateExperience();
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create poll.");
  }
}

export async function votePollAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAnyPermission(["engagement.respond", "engagement.read_self"]);
    const pollId = String(formData.get("pollId") ?? "");
    const optionId = String(formData.get("optionId") ?? "");
    const employee = await getEmployeeByUserId(actor.id);
    if (!employee) {
      return fail("A linked employee record is required.");
    }
    if (await getPollVote(pollId, employee.id)) {
      return fail("You have already voted in this poll.");
    }
    await db.insert(pollVotes).values({ pollId, optionId, employeeId: employee.id });
    revalidateExperience();
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to vote.");
  }
}

export async function closePollAction(pollId: string): Promise<ActionResult> {
  try {
    await requirePermission("engagement.manage");
    await db.update(polls).set({ status: "CLOSED" }).where(eq(polls.id, pollId));
    revalidateExperience();
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to close poll.");
  }
}
