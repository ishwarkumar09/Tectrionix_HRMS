"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { overtimeRequests } from "@/db/schema";
import { getAttendancePolicyForEmployee, getAttendanceRecordForDate } from "@/db/queries/attendance";
import {
  getEmployeeByUserId,
  getEmployeeRecord,
  listManagerLinks,
} from "@/db/queries/employees";
import { getOvertimeRequestById } from "@/db/queries/workforce";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { canViewEmployee } from "@/lib/employee-access";
import { isLoginAllowedStatus, type EmploymentStatus } from "@/lib/hrms-constants";
import { hasPermission, requireAuth } from "@/lib/permissions";
import { overtimeSubmitSchema, reviewSchema } from "@/lib/validators/workforce";
import { notificationDedupeKey, writeNotification } from "@/lib/notifications";

function revalidateOvertime() {
  revalidatePath("/attendance/overtime");
  revalidatePath("/attendance/my-attendance");
  revalidatePath("/");
}

export async function submitOvertimeAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireAuth();
    if (!hasPermission(user, "attendance.read_self")) {
      return fail("You do not have permission to request overtime.");
    }
    const employee = await getEmployeeByUserId(user.id);
    if (!employee) {
      return fail("No employee profile is linked to this account.");
    }
    if (!isLoginAllowedStatus(employee.employmentStatus as EmploymentStatus)) {
      return fail("Inactive employees cannot request overtime.");
    }
    const parsed = overtimeSubmitSchema.safeParse({
      workDate: formData.get("workDate"),
      minutes: formData.get("minutes"),
      reason: formData.get("reason"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid overtime request.");
    }
    const policy = await getAttendancePolicyForEmployee(
      employee.id,
      parsed.data.workDate,
    );
    if (!policy?.overtimeEnabled) {
      return fail("Overtime is not enabled on the assigned attendance policy.");
    }
    const record = await getAttendanceRecordForDate(employee.id, parsed.data.workDate);
    if (!record || record.overtimeMinutes <= 0) {
      return fail("No overtime minutes are recorded for that work date.");
    }
    if (parsed.data.minutes > record.overtimeMinutes) {
      return fail("Requested overtime cannot exceed the recorded overtime minutes.");
    }
    const [created] = await db
      .insert(overtimeRequests)
      .values({
        employeeId: employee.id,
        workDate: parsed.data.workDate,
        minutes: parsed.data.minutes,
        reason: parsed.data.reason,
        status: policy.overtimeRequiresApproval ? "PENDING" : "APPROVED",
      })
      .returning({ id: overtimeRequests.id });
    await writeAuditLog({
      actorId: user.id,
      action: "overtime.submitted",
      entityType: "overtime_request",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateOvertime();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to submit overtime.");
  }
}

export async function reviewOvertimeAction(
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
    const request = await getOvertimeRequestById(parsed.data.requestId);
    if (!request || request.status !== "PENDING") {
      return fail("Only pending overtime requests can be reviewed.");
    }
    const employee = await getEmployeeRecord(request.employeeId);
    if (!employee) {
      return fail("Employee record not found.");
    }
    const viewer = await getEmployeeByUserId(user.id);
    const links = await listManagerLinks();
    const canReview =
      hasPermission(user, "attendance.manage") ||
      (hasPermission(user, "overtime.approve") &&
        canViewEmployee(user, employee.id, viewer?.id ?? null, links));
    if (!canReview) {
      return fail("You are not allowed to review this overtime request.");
    }
    await db
      .update(overtimeRequests)
      .set({
        status: parsed.data.decision,
        reviewerId: user.id,
        reviewedAt: new Date(),
        reviewComment: parsed.data.reviewComment,
        updatedAt: new Date(),
      })
      .where(
        and(eq(overtimeRequests.id, request.id), eq(overtimeRequests.status, "PENDING")),
      );
    await writeNotification({
      userId: employee.userId,
      type: `overtime.${parsed.data.decision.toLowerCase()}`,
      title: `Overtime ${parsed.data.decision.toLowerCase()}`,
      message: `Your overtime request for ${request.workDate} was ${parsed.data.decision.toLowerCase()}.`,
      entityType: "overtime_request",
      entityId: request.id,
      dedupeKey: notificationDedupeKey(
        `overtime.${parsed.data.decision.toLowerCase()}`,
        request.id,
      ),
    });
    await writeAuditLog({
      actorId: user.id,
      action:
        parsed.data.decision === "APPROVED"
          ? "overtime.approved"
          : "overtime.rejected",
      entityType: "overtime_request",
      entityId: request.id,
    });
    revalidateOvertime();
    return ok({ id: request.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to review overtime.");
  }
}
