"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  certificates,
  courseEnrollments,
  courses,
  learningPathCourses,
  learningPaths,
  trainingSessions,
} from "@/db/schema";
import { getEmployeeByUserId, getEmployeeRecord } from "@/db/queries/employees";
import { getCourse, getEnrollment } from "@/db/queries/talent";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { notificationDedupeKey, writeNotification } from "@/lib/notifications";
import { hasPermission, requireAnyPermission, requirePermission } from "@/lib/permissions";
import {
  courseWriteSchema,
  enrollmentProgressSchema,
  learningPathWriteSchema,
} from "@/lib/validators/talent";
import { organizationEffectiveDate } from "@/services/employees/history";

function revalidateLearning(courseId?: string) {
  revalidatePath("/talent/my-learning");
  revalidatePath("/talent/courses");
  revalidatePath("/talent/reports");
  if (courseId) {
    revalidatePath(`/talent/courses/${courseId}`);
  }
}

function checkbox(formData: FormData, name: string) {
  return formData.get(name) === "on" || formData.get(name) === "true";
}

export async function createCourseAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("learning.manage");
    const parsed = courseWriteSchema.safeParse({
      title: formData.get("title"),
      description: formData.get("description") ?? "",
      categoryId: formData.get("categoryId") ?? "",
      instructorName: formData.get("instructorName") ?? "",
      delivery: formData.get("delivery"),
      mandatory: checkbox(formData, "mandatory"),
      externalUrl: formData.get("externalUrl") ?? "",
      durationHours: formData.get("durationHours") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid course.");
    }
    const viewer = await getEmployeeByUserId(actor.id);
    const [created] = await db
      .insert(courses)
      .values({
        ...parsed.data,
        ownerEmployeeId: viewer?.id ?? null,
        status: "PUBLISHED",
      })
      .returning({ id: courses.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "learning.course_created",
      entityType: "course",
      entityId: created.id,
    });
    revalidateLearning(created.id);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create course.");
  }
}

export async function enrollCourseAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAnyPermission(["learning.manage", "learning.read_self"]);
    const courseId = String(formData.get("courseId") ?? "");
    const requestedEmployeeId = String(formData.get("employeeId") ?? "");
    const course = await getCourse(courseId);
    if (!course || course.status !== "PUBLISHED") {
      return fail("Published course not found.");
    }
    const viewer = await getEmployeeByUserId(actor.id);
    const employeeId = hasPermission(actor, "learning.manage") && requestedEmployeeId
      ? requestedEmployeeId
      : viewer?.id;
    if (!employeeId) {
      return fail("A linked employee record is required.");
    }
    const [created] = await db
      .insert(courseEnrollments)
      .values({ courseId, employeeId, status: "ENROLLED" })
      .onConflictDoNothing()
      .returning({ id: courseEnrollments.id });
    if (!created) {
      return fail("This employee is already enrolled.");
    }
    const employee = await getEmployeeRecord(employeeId);
    if (employee?.userId) {
      await writeNotification({
        userId: employee.userId,
        type: "learning.course_assigned",
        title: "Course assigned",
        message: course.title,
        entityType: "course_enrollment",
        entityId: created.id,
        dedupeKey: notificationDedupeKey("learning.course_assigned", created.id),
      });
    }
    await writeAuditLog({
      actorId: actor.id,
      action: "learning.enrolled",
      entityType: "course_enrollment",
      entityId: created.id,
    });
    revalidateLearning(courseId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to enroll.");
  }
}

export async function updateEnrollmentProgressAction(
  formData: FormData,
): Promise<ActionResult> {
  try {
    const actor = await requireAnyPermission(["learning.manage", "learning.read_self"]);
    const parsed = enrollmentProgressSchema.safeParse({
      enrollmentId: formData.get("enrollmentId"),
      progress: formData.get("progress"),
      score: String(formData.get("score") ?? ""),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid progress.");
    }
    const enrollment = await getEnrollment(parsed.data.enrollmentId);
    if (!enrollment) {
      return fail("Enrollment not found.");
    }
    const viewer = await getEmployeeByUserId(actor.id);
    if (
      !hasPermission(actor, "learning.manage") &&
      enrollment.employeeId !== viewer?.id
    ) {
      return fail("You can update only your own learning progress.");
    }
    const completed = parsed.data.progress >= 100;
    const today = await organizationEffectiveDate();
    await db
      .update(courseEnrollments)
      .set({
        progress: parsed.data.progress.toFixed(2),
        score: parsed.data.score,
        status: completed ? "COMPLETED" : parsed.data.progress > 0 ? "IN_PROGRESS" : "ENROLLED",
        completedAt: completed ? new Date() : null,
      })
      .where(eq(courseEnrollments.id, enrollment.id));
    if (completed) {
      await db
        .insert(certificates)
        .values({
          enrollmentId: enrollment.id,
          employeeId: enrollment.employeeId,
          courseId: enrollment.courseId,
          issuedOn: today,
        })
        .onConflictDoNothing();
    }
    revalidateLearning(enrollment.courseId);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update progress.");
  }
}

export async function createLearningPathAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    await requirePermission("learning.manage");
    const parsed = learningPathWriteSchema.safeParse({
      name: formData.get("name"),
      description: formData.get("description") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid learning path.");
    }
    const [created] = await db
      .insert(learningPaths)
      .values(parsed.data)
      .returning({ id: learningPaths.id });
    const courseId = String(formData.get("courseId") ?? "");
    if (courseId) {
      await db.insert(learningPathCourses).values({
        pathId: created.id,
        courseId,
        sortOrder: 1,
      });
    }
    revalidateLearning();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create learning path.");
  }
}

export async function createTrainingSessionAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    await requirePermission("learning.manage");
    const courseId = String(formData.get("courseId") ?? "");
    const title = String(formData.get("title") ?? "").trim();
    const startsAt = String(formData.get("startsAt") ?? "");
    const endsAt = String(formData.get("endsAt") ?? "");
    const location = String(formData.get("location") ?? "").trim();
    if (!courseId || title.length < 2 || !startsAt || !endsAt) {
      return fail("Session title and times are required.");
    }
    const course = await getCourse(courseId);
    if (!course) {
      return fail("Course not found.");
    }
    const [created] = await db
      .insert(trainingSessions)
      .values({
        courseId,
        title,
        startsAt: new Date(startsAt),
        endsAt: new Date(endsAt),
        location: location.length ? location : null,
      })
      .returning({ id: trainingSessions.id });
    revalidateLearning(courseId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to schedule session.");
  }
}
