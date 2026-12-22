"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  attendanceRecords,
  employeeLeaveBalances,
  leaveBalanceTransactions,
  leaveRequests,
} from "@/db/schema";
import { getDefaultAttendancePolicy } from "@/db/queries/attendance";
import {
  getEmployeeByUserId,
  getEmployeeRecord,
  listManagerLinks,
} from "@/db/queries/employees";
import {
  getActivePolicyForLeaveType,
  getEmployeeLeaveBalance,
  getLeaveRequestById,
  getLeaveTypeById,
  listLeaveBlackouts,
  listOverlappingLeaveRequests,
} from "@/db/queries/leave";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { writeAuditLog } from "@/lib/audit";
import { isLoginAllowedStatus, type EmploymentStatus } from "@/lib/hrms-constants";
import { canReviewLeaveRequest } from "@/lib/leave-access";
import {
  canDeductBalance,
  computeAvailableBalance,
  daysBetween,
  eachDate,
} from "@/lib/leave-calculations";
import {
  isAllowedDocumentMime,
  MAX_DOCUMENT_BYTES,
  saveWorkforceAttachment,
} from "@/lib/document-storage";
import { currentLeaveYear } from "@/lib/leave-constants";
import { estimateLeaveDuration } from "@/lib/leave-duration";
import { notificationDedupeKey, writeNotification } from "@/lib/notifications";
import {
  managerUserIdForEmployee,
  notifyLeaveCancelled,
} from "@/services/notifications/events";
import { getOrganizationTimezone } from "@/lib/organization";
import { hasPermission, requireAuth } from "@/lib/permissions";
import { leaveApplySchema, leaveReviewSchema } from "@/lib/validators/leave";
import { ensureLeaveBalancesForEmployee } from "@/services/leave/balances";

type LeaveTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function revalidateLeave(employeeId: string) {
  revalidatePath("/");
  revalidatePath("/leave/my-requests");
  revalidatePath("/leave/team-requests");
  revalidatePath("/leave/calendar");
  revalidatePath("/notifications");
  revalidatePath(`/people/employees/${employeeId}`);
}

async function markAttendanceOnLeave(employeeId: string, startDate: string, endDate: string) {
  const policy = await getDefaultAttendancePolicy();
  if (!policy) {
    return;
  }
  for (const workDate of eachDate(startDate, endDate)) {
    const [existing] = await db
      .select()
      .from(attendanceRecords)
      .where(
        and(
          eq(attendanceRecords.employeeId, employeeId),
          eq(attendanceRecords.workDate, workDate),
        ),
      )
      .limit(1);
    if (!existing) {
      await db.insert(attendanceRecords).values({
        employeeId,
        workDate,
        policyId: policy.id,
        status: "ON_LEAVE",
        source: "ADMIN",
      });
    } else if (!existing.firstCheckInAt) {
      await db
        .update(attendanceRecords)
        .set({ status: "ON_LEAVE", updatedAt: new Date() })
        .where(eq(attendanceRecords.id, existing.id));
    }
  }
}

async function deductPaidLeave(
  tx: LeaveTx,
  input: {
    requestId: string;
    employeeId: string;
    leaveTypeId: string;
    startDate: string;
    endDate: string;
    duration: number;
    actorId: string;
  },
) {
  const leaveType = await getLeaveTypeById(input.leaveTypeId);
  const policy = await getActivePolicyForLeaveType(input.leaveTypeId, input.startDate);
  if (!leaveType || !policy) {
    throw new Error("Leave policy is missing.");
  }
  if (!leaveType.isPaid) {
    return;
  }

  const year = currentLeaveYear(input.startDate);
  const [balance] = await tx
    .select()
    .from(employeeLeaveBalances)
    .where(
      and(
        eq(employeeLeaveBalances.employeeId, input.employeeId),
        eq(employeeLeaveBalances.leavePolicyId, policy.id),
        eq(employeeLeaveBalances.periodYear, year),
      ),
    )
    .for("update")
    .limit(1);

  if (!balance) {
    throw new Error("Leave balance not found.");
  }

  const inserted = await tx
    .insert(leaveBalanceTransactions)
    .values({
      employeeId: input.employeeId,
      leaveRequestId: input.requestId,
      leavePolicyId: policy.id,
      transactionType: "USAGE",
      amount: Number(input.duration),
      description: `Leave usage for ${input.startDate} to ${input.endDate}`,
      createdBy: input.actorId,
    })
    .onConflictDoNothing()
    .returning({ id: leaveBalanceTransactions.id });

  if (inserted.length === 0) {
    return;
  }

  if (
    !canDeductBalance({
      available: Number(balance.available),
      duration: Number(input.duration),
      allowNegativeBalance: policy.allowNegativeBalance,
    })
  ) {
    throw new Error("You do not have enough leave balance for this request.");
  }

  const used = Number(balance.used) + Number(input.duration);
  const available = computeAvailableBalance({
    openingBalance: Number(balance.openingBalance),
    accrued: Number(balance.accrued),
    used,
    adjusted: Number(balance.adjusted),
  });
  await tx
    .update(employeeLeaveBalances)
    .set({ used, available, updatedAt: new Date() })
    .where(eq(employeeLeaveBalances.id, balance.id));
}

async function reversePaidLeave(
  tx: LeaveTx,
  input: {
    requestId: string;
    employeeId: string;
    leaveTypeId: string;
    startDate: string;
    duration: number;
    actorId: string;
  },
) {
  const leaveType = await getLeaveTypeById(input.leaveTypeId);
  const policy = await getActivePolicyForLeaveType(input.leaveTypeId, input.startDate);
  if (!leaveType?.isPaid || !policy) {
    return;
  }

  const year = currentLeaveYear(input.startDate);
  const [balance] = await tx
    .select()
    .from(employeeLeaveBalances)
    .where(
      and(
        eq(employeeLeaveBalances.employeeId, input.employeeId),
        eq(employeeLeaveBalances.leavePolicyId, policy.id),
        eq(employeeLeaveBalances.periodYear, year),
      ),
    )
    .for("update")
    .limit(1);

  if (!balance) {
    return;
  }

  const inserted = await tx
    .insert(leaveBalanceTransactions)
    .values({
      employeeId: input.employeeId,
      leaveRequestId: input.requestId,
      leavePolicyId: policy.id,
      transactionType: "REVERSAL",
      amount: Number(input.duration),
      description: "Leave cancellation reversal",
      createdBy: input.actorId,
    })
    .onConflictDoNothing()
    .returning({ id: leaveBalanceTransactions.id });

  if (inserted.length === 0) {
    return;
  }

  const used = Math.max(0, Number(balance.used) - Number(input.duration));
  const available = computeAvailableBalance({
    openingBalance: Number(balance.openingBalance),
    accrued: Number(balance.accrued),
    used,
    adjusted: Number(balance.adjusted),
  });
  await tx
    .update(employeeLeaveBalances)
    .set({ used, available, updatedAt: new Date() })
    .where(eq(employeeLeaveBalances.id, balance.id));
}

export async function applyLeaveAction(
  formData: FormData,
): Promise<ActionResult<{ id: string; duration: number }>> {
  try {
    const user = await requireAuth();
    if (!hasPermission(user, "leave.apply")) {
      return fail("You do not have permission to apply for leave.");
    }
    const employee = await getEmployeeByUserId(user.id);
    if (!employee) {
      return fail("No employee profile is linked to this account.");
    }
    if (!isLoginAllowedStatus(employee.employmentStatus as EmploymentStatus)) {
      return fail("Inactive employees cannot apply for leave.");
    }

    const parsed = leaveApplySchema.safeParse({
      leaveTypeId: formData.get("leaveTypeId"),
      startDate: formData.get("startDate"),
      endDate: formData.get("endDate"),
      isHalfDay: formData.get("isHalfDay") === "on",
      halfDayPeriod: formData.get("halfDayPeriod") ?? "",
      reason: formData.get("reason") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid leave request.");
    }

    const leaveType = await getLeaveTypeById(parsed.data.leaveTypeId);
    if (!leaveType || !leaveType.isActive) {
      return fail("Choose an active leave type.");
    }
    const policy = await getActivePolicyForLeaveType(
      leaveType.id,
      parsed.data.startDate,
    );
    if (!policy) {
      return fail("No active leave policy is configured for that type.");
    }
    if (parsed.data.isHalfDay && !policy.halfDayAllowed) {
      return fail("Half-day leave is not allowed by the assigned policy.");
    }
    if (policy.requiresReason && parsed.data.reason.length < 3) {
      return fail("Enter a reason for this leave request.");
    }
    const timezone = await getOrganizationTimezone();
    const today = getLocalWorkDate(new Date(), timezone);
    if (
      policy.minNoticeDays > 0 &&
      daysBetween(today, parsed.data.startDate) < policy.minNoticeDays
    ) {
      return fail(`This leave type needs at least ${policy.minNoticeDays} days of notice.`);
    }
    if (
      policy.probationRestricted &&
      employee.probationEndDate &&
      employee.probationEndDate >= parsed.data.startDate
    ) {
      return fail("This leave type is not available during probation.");
    }

    const duration = await estimateLeaveDuration({
      employeeId: employee.id,
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate,
      isHalfDay: parsed.data.isHalfDay,
      sandwichPolicy: policy.sandwichPolicy,
    });
    if (
      policy.maxDurationDays != null &&
      duration > Number(policy.maxDurationDays)
    ) {
      return fail(`This leave type allows at most ${policy.maxDurationDays} days.`);
    }
    const blackouts = await listLeaveBlackouts(policy.id);
    if (
      blackouts.some(
        (blackout) =>
          blackout.startDate <= parsed.data.endDate &&
          parsed.data.startDate <= blackout.endDate,
      )
    ) {
      return fail("The selected dates fall in a leave blackout period.");
    }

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
    } else if (policy.requiresAttachment) {
      return fail("This leave type requires a supporting attachment.");
    }
    if (duration <= 0) {
      return fail("The selected dates do not include any working days.");
    }

    const overlaps = await listOverlappingLeaveRequests(
      employee.id,
      parsed.data.startDate,
      parsed.data.endDate,
    );
    if (overlaps.length > 0) {
      return fail("This request overlaps an existing pending or approved leave.");
    }

    const year = currentLeaveYear(parsed.data.startDate);
    await ensureLeaveBalancesForEmployee(employee.id, year);
    const balance = await getEmployeeLeaveBalance(employee.id, policy.id, year);
    if (
      leaveType.isPaid &&
      balance &&
      !canDeductBalance({
        available: Number(balance.available),
        duration,
        allowNegativeBalance: policy.allowNegativeBalance,
      })
    ) {
      return fail("You do not have enough leave balance for this request.");
    }

    const status = leaveType.requiresApproval ? "PENDING" : "APPROVED";
    const created = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(leaveRequests)
        .values({
          employeeId: employee.id,
          leaveTypeId: leaveType.id,
          startDate: parsed.data.startDate,
          endDate: parsed.data.endDate,
          duration,
          isHalfDay: parsed.data.isHalfDay,
          halfDayPeriod: parsed.data.isHalfDay ? parsed.data.halfDayPeriod : null,
          reason: parsed.data.reason || "No reason provided",
          status,
          approvalStage: "MANAGER",
          attachmentStorageKey,
          attachmentFileName,
          attachmentMimeType,
        })
        .returning({ id: leaveRequests.id });

      if (status === "APPROVED") {
        await deductPaidLeave(tx, {
          requestId: row.id,
          employeeId: employee.id,
          leaveTypeId: leaveType.id,
          startDate: parsed.data.startDate,
          endDate: parsed.data.endDate,
          duration,
          actorId: user.id,
        });
      }

      return row;
    });

    if (status === "APPROVED") {
      await markAttendanceOnLeave(
        employee.id,
        parsed.data.startDate,
        parsed.data.endDate,
      );
    } else if (employee.managerId) {
      const manager = await getEmployeeRecord(employee.managerId);
      if (manager) {
        await writeNotification({
          userId: manager.userId,
          type: "leave.submitted",
          title: "Leave request submitted",
          message: `${employee.firstName} ${employee.lastName} requested ${leaveType.name}.`,
          entityType: "leave_request",
          entityId: created.id,
          dedupeKey: notificationDedupeKey("leave.submitted", created.id),
        });
      }
    }

    await writeAuditLog({
      actorId: user.id,
      action: "leave.submitted",
      entityType: "leave_request",
      entityId: created.id,
      afterData: { ...parsed.data, duration, status },
    });

    const { safeDispatchWorkflowTrigger } = await import("@/services/automation/engine");
    await safeDispatchWorkflowTrigger({
      trigger: status === "APPROVED" ? "leave.approved" : "leave.submitted",
      entityType: "leave_request",
      entityId: created.id,
      payload: {
        employeeId: employee.id,
        userId: employee.userId,
        status,
        leaveType: leaveType.name,
      },
      actorUserId: user.id,
    });

    revalidateLeave(employee.id);
    return ok({ id: created.id, duration });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to apply for leave.");
  }
}

export async function cancelLeaveAction(
  requestId: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireAuth();
    const request = await getLeaveRequestById(requestId);
    if (!request) {
      return fail("Leave request not found.");
    }
    const employee = await getEmployeeRecord(request.employeeId);
    if (!employee || employee.userId !== user.id) {
      return fail("You can cancel only your own leave request.");
    }

    const timezone = await getOrganizationTimezone();
    const today = getLocalWorkDate(new Date(), timezone);

    if (request.status === "PENDING" || request.status === "PENDING_HR") {
      await db
        .update(leaveRequests)
        .set({ status: "CANCELLED", updatedAt: new Date() })
        .where(
          and(
            eq(leaveRequests.id, request.id),
            inArray(leaveRequests.status, ["PENDING", "PENDING_HR"]),
          ),
        );
    } else if (request.status === "APPROVED" && request.startDate >= today) {
      await db.transaction(async (tx) => {
        await reversePaidLeave(tx, {
          requestId: request.id,
          employeeId: request.employeeId,
          leaveTypeId: request.leaveTypeId,
          startDate: request.startDate,
          duration: Number(request.duration),
          actorId: user.id,
        });
        await tx
          .update(leaveRequests)
          .set({ status: "CANCELLED", updatedAt: new Date() })
          .where(
            and(eq(leaveRequests.id, request.id), eq(leaveRequests.status, "APPROVED")),
          );
      });
    } else {
      return fail("This leave request can no longer be cancelled.");
    }

    await writeAuditLog({
      actorId: user.id,
      action: "leave.cancelled",
      entityType: "leave_request",
      entityId: request.id,
      beforeData: { status: request.status },
      afterData: { status: "CANCELLED" },
    });
    await notifyLeaveCancelled({
      managerUserId: await managerUserIdForEmployee(request.employeeId),
      employeeName: `${employee.firstName} ${employee.lastName}`,
      requestId: request.id,
    });

    revalidateLeave(request.employeeId);
    return ok({ id: request.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to cancel leave.");
  }
}

export async function reviewLeaveAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireAuth();
    const parsed = leaveReviewSchema.safeParse({
      requestId: formData.get("requestId"),
      decision: formData.get("decision"),
      reviewComment: formData.get("reviewComment") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid review.");
    }

    const request = await getLeaveRequestById(parsed.data.requestId);
    if (!request) {
      return fail("Leave request not found.");
    }
    if (request.status !== "PENDING" && request.status !== "PENDING_HR") {
      return fail("Only pending leave requests can be reviewed.");
    }

    const employee = await getEmployeeRecord(request.employeeId);
    if (!employee) {
      return fail("Employee record not found.");
    }
    const viewer = await getEmployeeByUserId(user.id);
    const links = await listManagerLinks();
    if (
      !canReviewLeaveRequest(
        user,
        employee.id,
        employee.userId,
        viewer?.id ?? null,
        links,
      )
    ) {
      return fail("You are not allowed to review this leave request.");
    }
    if (
      request.status === "PENDING_HR" &&
      !hasPermission(user, "leave.read_all") &&
      !hasPermission(user, "leave.manage_policy")
    ) {
      return fail("HR approval is required for this leave request.");
    }

    const policy = await getActivePolicyForLeaveType(
      request.leaveTypeId,
      request.startDate,
    );
    const needsHr =
      (policy?.approvalLevels ?? 1) > 1 &&
      request.status === "PENDING" &&
      parsed.data.decision === "APPROVED" &&
      !hasPermission(user, "leave.read_all") &&
      !hasPermission(user, "leave.manage_policy");
    const nextStatus = needsHr ? "PENDING_HR" : parsed.data.decision;

    const year = currentLeaveYear(request.startDate);
    await ensureLeaveBalancesForEmployee(request.employeeId, year);

    const now = new Date();
    const updated = await db.transaction(async (tx) => {
      const rows = await tx
        .update(leaveRequests)
        .set({
          status: nextStatus,
          approvalStage: needsHr ? "HR" : "COMPLETE",
          reviewerId: user.id,
          reviewedAt: now,
          reviewComment: parsed.data.reviewComment,
          updatedAt: now,
        })
        .where(
          and(
            eq(leaveRequests.id, request.id),
            inArray(leaveRequests.status, ["PENDING", "PENDING_HR"]),
          ),
        )
        .returning({ id: leaveRequests.id });

      if (rows.length === 0) {
        return rows;
      }

      if (nextStatus === "APPROVED") {
        await deductPaidLeave(tx, {
          requestId: request.id,
          employeeId: request.employeeId,
          leaveTypeId: request.leaveTypeId,
          startDate: request.startDate,
          endDate: request.endDate,
          duration: Number(request.duration),
          actorId: user.id,
        });
      }

      return rows;
    });

    if (updated.length === 0) {
      return fail("This leave request was already reviewed.");
    }

    if (nextStatus === "APPROVED") {
      await markAttendanceOnLeave(
        request.employeeId,
        request.startDate,
        request.endDate,
      );
    }

    await writeNotification({
      userId: employee.userId,
      type: `leave.${nextStatus.toLowerCase()}`,
      title: nextStatus === "PENDING_HR" ? "Leave pending HR" : `Leave ${nextStatus.toLowerCase()}`,
      message:
        nextStatus === "PENDING_HR"
          ? `Your leave request for ${request.startDate} is waiting for HR approval.`
          : `Your leave request for ${request.startDate} was ${nextStatus.toLowerCase()}.`,
      entityType: "leave_request",
      entityId: request.id,
      dedupeKey: notificationDedupeKey(
        `leave.${parsed.data.decision.toLowerCase()}`,
        request.id,
      ),
    });

    await writeAuditLog({
      actorId: user.id,
      action:
        nextStatus === "APPROVED"
          ? "leave.approved"
          : nextStatus === "PENDING_HR"
            ? "leave.manager_approved"
            : "leave.rejected",
      entityType: "leave_request",
      entityId: request.id,
      beforeData: { status: request.status, duration: request.duration },
      afterData: {
        status: nextStatus,
        reviewComment: parsed.data.reviewComment,
      },
    });

    if (nextStatus === "APPROVED") {
      const { safeDispatchWorkflowTrigger } = await import("@/services/automation/engine");
      await safeDispatchWorkflowTrigger({
        trigger: "leave.approved",
        entityType: "leave_request",
        entityId: request.id,
        payload: {
          employeeId: request.employeeId,
          status: nextStatus,
        },
        actorUserId: user.id,
      });
    }

    revalidateLeave(employee.id);
    return ok({ id: request.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to review leave.");
  }
}
