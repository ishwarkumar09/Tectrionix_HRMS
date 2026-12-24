import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  employeeLeaveBalances,
  holidays,
  leaveBalanceTransactions,
  leavePolicies,
  leaveRequests,
  leaveTypes,
} from "@/db/schema";
import { getEmployeeByUserId, getEmployeeRecord } from "@/db/queries/employees";
import {
  getEmployeeLeaveBalance,
  getHolidayByDate,
  getLeaveRequest,
  getLeaveTypeWithPolicy,
  listActiveEmployeeIds,
  listHolidayDates,
  listLeaveAdminUserIds,
  listLeaveTypesWithPolicy,
  listOverlappingLeaveRequests,
  pendingLeaveDuration,
} from "@/db/queries/leave";
import { writeAuditLog } from "@/lib/audit";
import { getLocalWorkDate } from "@/lib/dates";
import {
  availableLeaveBalance,
  DEFAULT_LEAVE_TYPES,
  leaveDuration,
} from "@/lib/leave";
import { notificationDedupeKey, writeNotification, writeNotifications } from "@/lib/notifications";
import { getOrganizationTimezone } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { isProjectAdmin } from "@/lib/project-access";

type AccessUser = {
  id: string;
  permissions: readonly string[];
  roles: readonly string[];
};

function currentYear(today: string) {
  return Number(today.slice(0, 4));
}

export function canManageLeave(user: AccessUser) {
  return isProjectAdmin(user) || hasPermission(user, "employees.manage");
}

export async function canReviewLeaveRequest(user: AccessUser, employeeId: string) {
  const requester = await getEmployeeRecord(employeeId);
  if (!requester || requester.userId === user.id) {
    return false;
  }
  if (canManageLeave(user)) {
    return true;
  }
  const reviewer = await getEmployeeByUserId(user.id);
  return Boolean(reviewer && requester.managerId === reviewer.id);
}

export async function ensureLeaveCatalog(year?: number) {
  const timezone = await getOrganizationTimezone();
  const today = getLocalWorkDate(new Date(), timezone);
  const periodYear = year ?? currentYear(today);
  const existingTypes = await db.select().from(leaveTypes);
  const typeByCode = new Map(existingTypes.map((row) => [row.code, row]));

  for (const item of DEFAULT_LEAVE_TYPES) {
    let type = typeByCode.get(item.code);
    if (!type) {
      const [created] = await db
        .insert(leaveTypes)
        .values({
          name: item.name,
          code: item.code,
          description: item.description,
          isPaid: item.isPaid,
          requiresApproval: true,
        })
        .returning();
      type = created;
      typeByCode.set(item.code, created);
    }

    const [policy] = await db
      .select()
      .from(leavePolicies)
      .where(eq(leavePolicies.leaveTypeId, type.id))
      .limit(1);
    if (!policy) {
      await db.insert(leavePolicies).values({
        name: `${item.name} policy`,
        leaveTypeId: type.id,
        annualAllowance: item.annualAllowance,
        halfDayAllowed: item.halfDayAllowed,
        requiresReason: true,
        allowNegativeBalance: !item.isPaid,
        effectiveFrom: `${periodYear}-01-01`,
      });
    }
  }

  const [earnedLeave] = await db
    .select()
    .from(leaveTypes)
    .where(eq(leaveTypes.code, "EL"))
    .limit(1);
  if (earnedLeave?.isActive) {
    const [earnedRequest] = await db
      .select({ id: leaveRequests.id })
      .from(leaveRequests)
      .where(eq(leaveRequests.leaveTypeId, earnedLeave.id))
      .limit(1);
    if (!earnedRequest) {
      await db
        .update(leaveTypes)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(leaveTypes.id, earnedLeave.id));
    }
  }

  const policies = await listLeaveTypesWithPolicy();
  const employeeIds = await listActiveEmployeeIds();
  for (const employeeId of employeeIds) {
    for (const policy of policies) {
      const existing = await getEmployeeLeaveBalance(employeeId, policy.policyId, periodYear);
      if (existing) {
        continue;
      }
      const allowance = Number(policy.annualAllowance);
      await db
        .insert(employeeLeaveBalances)
        .values({
          employeeId,
          leavePolicyId: policy.policyId,
          periodYear,
          openingBalance: 0,
          accrued: allowance,
          used: 0,
          adjusted: 0,
          available: allowance,
        })
        .onConflictDoNothing();
    }
  }
}

async function requireLinkedEmployee(userId: string) {
  const employee = await getEmployeeByUserId(userId);
  if (!employee) {
    throw new Error("No employee profile is linked to this account.");
  }
  if (employee.employmentStatus !== "ACTIVE" && employee.employmentStatus !== "ON_LEAVE") {
    throw new Error("This account cannot apply for leave.");
  }
  return employee;
}

export async function applyForLeave(input: {
  userId: string;
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  isHalfDay: boolean;
  halfDayPeriod?: string | null;
  reason: string;
}) {
  await ensureLeaveCatalog();
  const employee = await requireLinkedEmployee(input.userId);
  const leaveType = await getLeaveTypeWithPolicy(input.leaveTypeId);
  if (!leaveType) {
    throw new Error("Choose a valid leave type.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(input.endDate)) {
    throw new Error("Enter valid leave dates.");
  }
  if (input.endDate < input.startDate) {
    throw new Error("The end date must be on or after the start date.");
  }
  if (input.startDate.slice(0, 4) !== input.endDate.slice(0, 4)) {
    throw new Error("Leave cannot span two calendar years. Submit a separate request for each year.");
  }
  if (input.isHalfDay) {
    if (!leaveType.halfDayAllowed) {
      throw new Error("Half-day leave is not allowed for this leave type.");
    }
    if (input.startDate !== input.endDate) {
      throw new Error("Half-day leave must use the same start and end date.");
    }
  }
  const reason = input.reason.trim();
  if (leaveType.requiresReason && !reason) {
    throw new Error("A reason is required.");
  }

  const holidaysForYear = await listHolidayDates();
  const duration = leaveDuration({
    startDate: input.startDate,
    endDate: input.endDate,
    isHalfDay: input.isHalfDay,
    holidays: holidaysForYear,
  });
  if (duration <= 0) {
    throw new Error("The selected dates have no working days after weekends and holidays.");
  }

  const overlapping = await listOverlappingLeaveRequests({
    employeeId: employee.id,
    startDate: input.startDate,
    endDate: input.endDate,
  });
  if (overlapping.length > 0) {
    throw new Error("This request overlaps an existing pending or approved leave.");
  }

  const year = currentYear(input.startDate);
  const balance = await getEmployeeLeaveBalance(employee.id, leaveType.policyId, year);
  if (!balance) {
    throw new Error("No leave balance is available for this type.");
  }
  const pending = await pendingLeaveDuration(employee.id, leaveType.id);
  const remaining = availableLeaveBalance(balance) - pending;
  if (!leaveType.allowNegativeBalance && remaining < duration) {
    throw new Error("You do not have enough leave balance for this request.");
  }

  const [created] = await db
    .insert(leaveRequests)
    .values({
      employeeId: employee.id,
      leaveTypeId: leaveType.id,
      startDate: input.startDate,
      endDate: input.endDate,
      duration,
      isHalfDay: input.isHalfDay,
      halfDayPeriod: input.isHalfDay ? input.halfDayPeriod || "MORNING" : null,
      reason: reason || "Leave request",
      status: "PENDING",
      approvalStage: "MANAGER",
    })
    .returning();

  await writeAuditLog({
    actorId: input.userId,
    action: "leave.apply",
    entityType: "leave_request",
    entityId: created.id,
    afterData: { startDate: input.startDate, endDate: input.endDate, duration },
  });

  const recipients = new Set(await listLeaveAdminUserIds());
  if (employee.managerId) {
    const manager = await getEmployeeRecord(employee.managerId);
    if (manager?.userId) {
      recipients.add(manager.userId);
    }
  }
  recipients.delete(input.userId);
  await writeNotifications(
    [...recipients].map((userId) => ({
      userId,
      type: "leave.requested",
      title: "Leave request submitted",
      message: `${employee.firstName} ${employee.lastName} requested ${leaveType.name} from ${input.startDate} to ${input.endDate}.`,
      entityType: "leave",
      entityId: created.id,
      dedupeKey: notificationDedupeKey("leave.requested", created.id, userId),
    })),
  );

  return created;
}

export async function cancelLeaveRequest(input: { userId: string; requestId: string }) {
  const employee = await requireLinkedEmployee(input.userId);
  const request = await getLeaveRequest(input.requestId);
  if (!request || request.employeeId !== employee.id) {
    throw new Error("Leave request not found.");
  }
  if (request.status !== "PENDING") {
    throw new Error("Only pending leave can be cancelled.");
  }

  const [updated] = await db
    .update(leaveRequests)
    .set({
      status: "CANCELLED",
      updatedAt: new Date(),
    })
    .where(and(eq(leaveRequests.id, request.id), eq(leaveRequests.status, "PENDING")))
    .returning();
  if (!updated) {
    throw new Error("This leave request can no longer be cancelled.");
  }

  await writeAuditLog({
    actorId: input.userId,
    action: "leave.cancel",
    entityType: "leave_request",
    entityId: request.id,
  });
  return updated;
}

async function reviewLeaveRequest(input: {
  actor: AccessUser;
  requestId: string;
  status: "APPROVED" | "REJECTED";
  comment?: string | null;
}) {
  await ensureLeaveCatalog();
  const request = await getLeaveRequest(input.requestId);
  if (!request) {
    throw new Error("Leave request not found.");
  }
  if (!(await canReviewLeaveRequest(input.actor, request.employeeId))) {
    throw new Error("You cannot review this leave request.");
  }
  if (request.status === input.status) {
    return request;
  }
  if (request.status !== "PENDING") {
    throw new Error("Only pending leave can be reviewed.");
  }

  const leaveType = await getLeaveTypeWithPolicy(request.leaveTypeId);
  if (!leaveType) {
    throw new Error("Leave type is no longer available.");
  }
  const requester = await getEmployeeRecord(request.employeeId);
  if (!requester) {
    throw new Error("Employee not found.");
  }

  if (input.status === "REJECTED") {
    const [updated] = await db
      .update(leaveRequests)
      .set({
        status: "REJECTED",
        reviewerId: input.actor.id,
        reviewedAt: new Date(),
        reviewComment: input.comment?.trim() || null,
        updatedAt: new Date(),
      })
      .where(and(eq(leaveRequests.id, request.id), eq(leaveRequests.status, "PENDING")))
      .returning();
    if (!updated) {
      throw new Error("This leave request was already reviewed.");
    }
    await writeAuditLog({
      actorId: input.actor.id,
      action: "leave.reject",
      entityType: "leave_request",
      entityId: request.id,
    });
    await writeNotification({
      userId: requester.userId,
      type: "leave.rejected",
      title: "Leave request rejected",
      message: `Your ${leaveType.name} request from ${request.startDate} to ${request.endDate} was rejected.`,
      entityType: "leave",
      entityId: request.id,
      dedupeKey: notificationDedupeKey("leave.rejected", request.id),
    });
    return updated;
  }

  const year = currentYear(request.startDate);
  const updated = await db.transaction(async (tx) => {
    const [approved] = await tx
      .update(leaveRequests)
      .set({
        status: "APPROVED",
        reviewerId: input.actor.id,
        reviewedAt: new Date(),
        reviewComment: input.comment?.trim() || null,
        approvalStage: "COMPLETE",
        updatedAt: new Date(),
      })
      .where(and(eq(leaveRequests.id, request.id), eq(leaveRequests.status, "PENDING")))
      .returning();
    if (!approved) {
      return null;
    }

    const [balance] = await tx
      .select()
      .from(employeeLeaveBalances)
      .where(
        and(
          eq(employeeLeaveBalances.employeeId, request.employeeId),
          eq(employeeLeaveBalances.leavePolicyId, leaveType.policyId),
          eq(employeeLeaveBalances.periodYear, year),
        ),
      )
      .limit(1);
    if (!balance) {
      throw new Error("No leave balance is available for this type.");
    }

    const duration = Number(request.duration);
    const nextUsed = Number(balance.used) + duration;
    const nextAvailable = availableLeaveBalance({
      openingBalance: Number(balance.openingBalance),
      accrued: Number(balance.accrued),
      adjusted: Number(balance.adjusted),
      used: nextUsed,
    });
    if (!leaveType.allowNegativeBalance && nextAvailable < 0) {
      throw new Error("Approving this request would exceed the remaining leave balance.");
    }

    const inserted = await tx
      .insert(leaveBalanceTransactions)
      .values({
        employeeId: request.employeeId,
        leaveRequestId: request.id,
        leavePolicyId: leaveType.policyId,
        transactionType: "USAGE",
        amount: duration,
        description: `${leaveType.name} approved`,
        createdBy: input.actor.id,
      })
      .onConflictDoNothing()
      .returning();

    if (inserted.length > 0) {
      await tx
        .update(employeeLeaveBalances)
        .set({
          used: nextUsed,
          available: nextAvailable,
          updatedAt: new Date(),
        })
        .where(eq(employeeLeaveBalances.id, balance.id));
    }

    return approved;
  });

  if (!updated) {
    const current = await getLeaveRequest(request.id);
    if (current?.status === "APPROVED") {
      return current;
    }
    throw new Error("This leave request was already reviewed.");
  }

  await writeAuditLog({
    actorId: input.actor.id,
    action: "leave.approve",
    entityType: "leave_request",
    entityId: request.id,
  });
  await writeNotification({
    userId: requester.userId,
    type: "leave.approved",
    title: "Leave request approved",
    message: `Your ${leaveType.name} request from ${request.startDate} to ${request.endDate} was approved.`,
    entityType: "leave",
    entityId: request.id,
    dedupeKey: notificationDedupeKey("leave.approved", request.id),
  });
  return updated;
}

export async function approveLeaveRequest(input: {
  actor: AccessUser;
  requestId: string;
  comment?: string | null;
}) {
  return reviewLeaveRequest({ ...input, status: "APPROVED" });
}

export async function rejectLeaveRequest(input: {
  actor: AccessUser;
  requestId: string;
  comment?: string | null;
}) {
  return reviewLeaveRequest({ ...input, status: "REJECTED" });
}

export async function addHoliday(input: {
  actorId: string;
  name: string;
  holidayDate: string;
}) {
  const name = input.name.trim();
  if (!name) {
    throw new Error("Holiday name is required.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.holidayDate)) {
    throw new Error("Enter a valid holiday date.");
  }
  const existing = await getHolidayByDate(input.holidayDate);
  if (existing) {
    throw new Error("A holiday already exists on this date.");
  }
  const [created] = await db
    .insert(holidays)
    .values({
      name,
      holidayDate: input.holidayDate,
      scope: "ORGANIZATION",
    })
    .returning();
  await writeAuditLog({
    actorId: input.actorId,
    action: "leave.holiday.create",
    entityType: "holiday",
    entityId: created.id,
    afterData: { name, holidayDate: input.holidayDate },
  });
  return created;
}
