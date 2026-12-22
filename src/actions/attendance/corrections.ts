"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  attendanceCorrectionRequests,
  attendanceRecords,
  attendanceSessions,
} from "@/db/schema";
import {
  getAttendancePolicyForEmployee,
  getAttendanceRecordForDate,
  getCorrectionRequestById,
  getDefaultAttendancePolicy,
  listAttendanceSessions,
} from "@/db/queries/attendance";
import {
  getEmployeeByUserId,
  getEmployeeRecord,
  listManagerLinks,
} from "@/db/queries/employees";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import {
  canCancelAttendanceCorrection,
  canReviewAttendanceCorrection,
  canSubmitAttendanceCorrection,
} from "@/lib/attendance-corrections";
import { getLocalWorkDate, zonedLocalToUtc } from "@/lib/attendance-dates";
import { writeAuditLog } from "@/lib/audit";
import { isLoginAllowedStatus, type EmploymentStatus } from "@/lib/hrms-constants";
import { hasPermission, requireAuth } from "@/lib/permissions";
import {
  isAllowedDocumentMime,
  MAX_DOCUMENT_BYTES,
  saveWorkforceAttachment,
} from "@/lib/document-storage";
import {
  correctionReviewSchema,
  correctionSubmitSchema,
} from "@/lib/validators/attendance";
import { recomputeAttendanceRecord } from "@/services/attendance/recompute";
import {
  notifyCorrectionReviewed,
  notifyCorrectionSubmitted,
} from "@/services/notifications/events";

function revalidateCorrections(employeeId: string) {
  revalidatePath("/");
  revalidatePath("/attendance/my-attendance");
  revalidatePath("/attendance/team");
  revalidatePath("/attendance/reports");
  revalidatePath("/attendance/corrections");
  revalidatePath(`/people/employees/${employeeId}`);
}

export async function submitCorrectionAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireAuth();
    if (!canSubmitAttendanceCorrection(user)) {
      return fail("You do not have permission to submit a correction.");
    }

    const employee = await getEmployeeByUserId(user.id);
    if (!employee) {
      return fail("No employee profile is linked to this account.");
    }
    if (!isLoginAllowedStatus(employee.employmentStatus as EmploymentStatus)) {
      return fail("Inactive employees cannot submit attendance corrections.");
    }

    const parsed = correctionSubmitSchema.safeParse({
      workDate: formData.get("workDate"),
      checkInTime: formData.get("checkInTime") ?? "",
      checkOutTime: formData.get("checkOutTime") ?? "",
      reason: formData.get("reason"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid correction request.");
    }

    const policy =
      (await getAttendancePolicyForEmployee(employee.id, parsed.data.workDate)) ??
      (await getDefaultAttendancePolicy());
    if (!policy) {
      return fail("No attendance policy is assigned.");
    }

    const requestedCheckInAt = parsed.data.checkInTime
      ? zonedLocalToUtc(parsed.data.workDate, parsed.data.checkInTime, policy.timezone)
      : null;
    const requestedCheckOutAt = parsed.data.checkOutTime
      ? zonedLocalToUtc(
          parsed.data.workDate,
          parsed.data.checkOutTime,
          policy.timezone,
        )
      : null;

    if (
      requestedCheckInAt &&
      requestedCheckOutAt &&
      requestedCheckOutAt <= requestedCheckInAt
    ) {
      return fail("Requested check-out must be after check-in.");
    }

    if (
      requestedCheckInAt &&
      getLocalWorkDate(requestedCheckInAt, policy.timezone) !== parsed.data.workDate
    ) {
      return fail("Requested check-in must fall on the selected work date.");
    }

    const record = await getAttendanceRecordForDate(
      employee.id,
      parsed.data.workDate,
    );

    let attachmentStorageKey: string | null = null;
    let attachmentFileName: string | null = null;
    let attachmentMimeType: string | null = null;
    const file = formData.get("attachment");
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_DOCUMENT_BYTES) {
        return fail("Attachments must be 10 MB or smaller.");
      }
      if (!isAllowedDocumentMime(file.type)) {
        return fail("Attachments must be PDF, JPEG, PNG, or WebP.");
      }
      attachmentStorageKey = await saveWorkforceAttachment({
        employeeId: employee.id,
        fileName: file.name,
        bytes: Buffer.from(await file.arrayBuffer()),
      });
      attachmentFileName = file.name;
      attachmentMimeType = file.type;
    } else if (policy.requireCorrectionAttachment) {
      return fail("This policy requires a supporting attachment.");
    }

    const [created] = await db
      .insert(attendanceCorrectionRequests)
      .values({
        employeeId: employee.id,
        attendanceRecordId: record?.id ?? null,
        workDate: parsed.data.workDate,
        requestedCheckInAt,
        requestedCheckOutAt,
        reason: parsed.data.reason,
        status: "PENDING",
        approvalStage: "MANAGER",
        attachmentStorageKey,
        attachmentFileName,
        attachmentMimeType,
      })
      .returning({ id: attendanceCorrectionRequests.id });

    await writeAuditLog({
      actorId: user.id,
      action: "attendance.correction_submitted",
      entityType: "attendance_correction_request",
      entityId: created.id,
      afterData: {
        workDate: parsed.data.workDate,
        requestedCheckInAt: requestedCheckInAt?.toISOString() ?? null,
        requestedCheckOutAt: requestedCheckOutAt?.toISOString() ?? null,
        reason: parsed.data.reason,
      },
    });
    await notifyCorrectionSubmitted({
      employeeId: employee.id,
      employeeName: `${employee.firstName} ${employee.lastName}`,
      requestId: created.id,
      workDate: parsed.data.workDate,
    });

    revalidateCorrections(employee.id);
    return ok({ id: created.id });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to submit the correction.",
    );
  }
}

export async function cancelCorrectionAction(
  requestId: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireAuth();
    const request = await getCorrectionRequestById(requestId);
    if (!request) {
      return fail("Correction request not found.");
    }
    const employee = await getEmployeeRecord(request.employeeId);
    if (!employee || !canCancelAttendanceCorrection(user, employee.userId, request.status)) {
      return fail("You can cancel only your own pending correction request.");
    }

    await db
      .update(attendanceCorrectionRequests)
      .set({ status: "CANCELLED", updatedAt: new Date() })
      .where(
        and(
          eq(attendanceCorrectionRequests.id, request.id),
          inArray(attendanceCorrectionRequests.status, ["PENDING", "PENDING_HR"]),
        ),
      );

    await writeAuditLog({
      actorId: user.id,
      action: "attendance.correction_cancelled",
      entityType: "attendance_correction_request",
      entityId: request.id,
      beforeData: { status: request.status },
      afterData: { status: "CANCELLED" },
    });

    revalidateCorrections(request.employeeId);
    return ok({ id: request.id });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to cancel the correction.",
    );
  }
}

export async function reviewCorrectionAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireAuth();
    const parsed = correctionReviewSchema.safeParse({
      requestId: formData.get("requestId"),
      decision: formData.get("decision"),
      reviewComment: formData.get("reviewComment") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid review.");
    }

    const request = await getCorrectionRequestById(parsed.data.requestId);
    if (!request) {
      return fail("Correction request not found.");
    }
    if (request.status !== "PENDING" && request.status !== "PENDING_HR") {
      return fail("Only pending correction requests can be reviewed.");
    }

    const employee = await getEmployeeRecord(request.employeeId);
    if (!employee) {
      return fail("Employee record not found.");
    }

    const viewer = await getEmployeeByUserId(user.id);
    const links = await listManagerLinks();
    if (
      !canReviewAttendanceCorrection(
        user,
        employee.id,
        employee.userId,
        viewer?.id ?? null,
        links,
      )
    ) {
      return fail("You are not allowed to review this correction request.");
    }

    if (
      request.status === "PENDING_HR" &&
      !hasPermission(user, "attendance.manage")
    ) {
      return fail("HR approval is required for this correction request.");
    }

    const reviewPolicy =
      (await getAttendancePolicyForEmployee(employee.id, request.workDate)) ??
      (await getDefaultAttendancePolicy());
    const needsHr =
      (reviewPolicy?.correctionApprovalLevels ?? 1) > 1 &&
      request.status === "PENDING" &&
      parsed.data.decision === "APPROVED" &&
      !hasPermission(user, "attendance.manage");

    const now = new Date();

    if (needsHr) {
      await db
        .update(attendanceCorrectionRequests)
        .set({
          status: "PENDING_HR",
          approvalStage: "HR",
          reviewerId: user.id,
          reviewedAt: now,
          reviewComment: parsed.data.reviewComment,
          updatedAt: now,
        })
        .where(
          and(
            eq(attendanceCorrectionRequests.id, request.id),
            eq(attendanceCorrectionRequests.status, "PENDING"),
          ),
        );
      revalidateCorrections(employee.id);
      return ok({ id: request.id });
    }

    if (parsed.data.decision === "REJECTED") {
      await db
        .update(attendanceCorrectionRequests)
        .set({
          status: "REJECTED",
          reviewerId: user.id,
          reviewedAt: now,
          reviewComment: parsed.data.reviewComment,
          updatedAt: now,
        })
        .where(
          and(
            eq(attendanceCorrectionRequests.id, request.id),
            inArray(attendanceCorrectionRequests.status, ["PENDING", "PENDING_HR"]),
          ),
        );

      await writeAuditLog({
        actorId: user.id,
        action: "attendance.correction_rejected",
        entityType: "attendance_correction_request",
        entityId: request.id,
        beforeData: { status: "PENDING" },
        afterData: {
          status: "REJECTED",
          reviewComment: parsed.data.reviewComment,
        },
      });

      await notifyCorrectionReviewed({
        employeeUserId: employee.userId,
        requestId: request.id,
        workDate: request.workDate,
        decision: "REJECTED",
      });
      revalidateCorrections(employee.id);
      return ok({ id: request.id });
    }

    const policy =
      (await getAttendancePolicyForEmployee(employee.id, request.workDate)) ??
      (await getDefaultAttendancePolicy());
    if (!policy) {
      return fail("No attendance policy is assigned.");
    }

    const beforeRecord = request.attendanceRecordId
      ? await getAttendanceRecordForDate(employee.id, request.workDate)
      : await getAttendanceRecordForDate(employee.id, request.workDate);
    const beforeSessions = beforeRecord
      ? await listAttendanceSessions(beforeRecord.id)
      : [];

    const recordId = await db.transaction(async (tx) => {
      const locked = await tx
        .update(attendanceCorrectionRequests)
        .set({
          status: "APPROVED",
          reviewerId: user.id,
          reviewedAt: now,
          reviewComment: parsed.data.reviewComment,
          updatedAt: now,
        })
        .where(
          and(
            eq(attendanceCorrectionRequests.id, request.id),
            inArray(attendanceCorrectionRequests.status, ["PENDING", "PENDING_HR"]),
          ),
        )
        .returning({ id: attendanceCorrectionRequests.id });

      if (locked.length === 0) {
        throw new Error("This correction request was already reviewed.");
      }

      let record = beforeRecord;
      if (!record) {
        if (!request.requestedCheckInAt) {
          throw new Error("A new attendance record needs a requested check-in.");
        }
        const [created] = await tx
          .insert(attendanceRecords)
          .values({
            employeeId: employee.id,
            workDate: request.workDate,
            policyId: policy.id,
            status: "PENDING",
            firstCheckInAt: request.requestedCheckInAt,
            source: "ADMIN",
          })
          .returning();
        record = created;
      }

      const sessions = await tx
        .select()
        .from(attendanceSessions)
        .where(eq(attendanceSessions.attendanceRecordId, record.id))
        .orderBy(attendanceSessions.checkInAt);

      if (sessions.length === 0) {
        if (!request.requestedCheckInAt) {
          throw new Error("A correction without an existing session needs a check-in.");
        }
        await tx.insert(attendanceSessions).values({
          attendanceRecordId: record.id,
          employeeId: employee.id,
          checkInAt: request.requestedCheckInAt,
          checkOutAt: request.requestedCheckOutAt,
          checkInSource: "ADMIN",
          checkOutSource: request.requestedCheckOutAt ? "ADMIN" : null,
        });
      } else {
        const first = sessions[0];
        const last = sessions[sessions.length - 1];
        if (request.requestedCheckInAt) {
          await tx
            .update(attendanceSessions)
            .set({
              checkInAt: request.requestedCheckInAt,
              checkInSource: "ADMIN",
              updatedAt: now,
            })
            .where(eq(attendanceSessions.id, first.id));
        }
        if (request.requestedCheckOutAt) {
          await tx
            .update(attendanceSessions)
            .set({
              checkOutAt: request.requestedCheckOutAt,
              checkOutSource: "ADMIN",
              updatedAt: now,
            })
            .where(eq(attendanceSessions.id, last.id));
        }
      }

      await tx
        .update(attendanceCorrectionRequests)
        .set({ attendanceRecordId: record.id, updatedAt: now })
        .where(eq(attendanceCorrectionRequests.id, request.id));

      await recomputeAttendanceRecord(record.id, now, tx);
      return record.id;
    });

    await notifyCorrectionReviewed({
      employeeUserId: employee.userId,
      requestId: request.id,
      workDate: request.workDate,
      decision: "APPROVED",
    });
    await writeAuditLog({
      actorId: user.id,
      action: "attendance.correction_approved",
      entityType: "attendance_record",
      entityId: recordId,
      beforeData: {
        record: beforeRecord,
        sessions: beforeSessions.map((session) => ({
          id: session.id,
          checkInAt: session.checkInAt.toISOString(),
          checkOutAt: session.checkOutAt?.toISOString() ?? null,
        })),
      },
      afterData: {
        requestId: request.id,
        requestedCheckInAt: request.requestedCheckInAt?.toISOString() ?? null,
        requestedCheckOutAt: request.requestedCheckOutAt?.toISOString() ?? null,
        reviewComment: parsed.data.reviewComment,
      },
    });

    revalidateCorrections(employee.id);
    return ok({ id: request.id });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to review the correction.",
    );
  }
}
