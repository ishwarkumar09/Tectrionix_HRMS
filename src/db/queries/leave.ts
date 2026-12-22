import { and, asc, desc, eq, gte, inArray, isNull, lte, or } from "drizzle-orm";
import { db } from "@/db";
import {
  departments,
  employeeLeaveBalances,
  employees,
  holidays,
  leaveBalanceTransactions,
  leaveBlackoutDates,
  leavePolicies,
  leaveRequests,
  leaveTypes,
} from "@/db/schema";

export async function listLeaveTypes(activeOnly = false) {
  return db
    .select()
    .from(leaveTypes)
    .where(activeOnly ? eq(leaveTypes.isActive, true) : undefined)
    .orderBy(asc(leaveTypes.name));
}

export async function getLeaveTypeById(id: string) {
  const [row] = await db.select().from(leaveTypes).where(eq(leaveTypes.id, id)).limit(1);
  return row ?? null;
}

export async function listLeavePolicies() {
  return db
    .select({
      id: leavePolicies.id,
      name: leavePolicies.name,
      leaveTypeId: leavePolicies.leaveTypeId,
      annualAllowance: leavePolicies.annualAllowance,
      carryForwardLimit: leavePolicies.carryForwardLimit,
      allowNegativeBalance: leavePolicies.allowNegativeBalance,
      halfDayAllowed: leavePolicies.halfDayAllowed,
      requiresReason: leavePolicies.requiresReason,
      minNoticeDays: leavePolicies.minNoticeDays,
      maxDurationDays: leavePolicies.maxDurationDays,
      sandwichPolicy: leavePolicies.sandwichPolicy,
      probationRestricted: leavePolicies.probationRestricted,
      requiresAttachment: leavePolicies.requiresAttachment,
      approvalLevels: leavePolicies.approvalLevels,
      accrualType: leavePolicies.accrualType,
      effectiveFrom: leavePolicies.effectiveFrom,
      effectiveTo: leavePolicies.effectiveTo,
      leaveTypeName: leaveTypes.name,
      leaveTypeCode: leaveTypes.code,
      isPaid: leaveTypes.isPaid,
      requiresApproval: leaveTypes.requiresApproval,
    })
    .from(leavePolicies)
    .innerJoin(leaveTypes, eq(leavePolicies.leaveTypeId, leaveTypes.id))
    .orderBy(asc(leavePolicies.name));
}

export async function getActivePolicyForLeaveType(leaveTypeId: string, onDate: string) {
  const [row] = await db
    .select()
    .from(leavePolicies)
    .where(
      and(
        eq(leavePolicies.leaveTypeId, leaveTypeId),
        lte(leavePolicies.effectiveFrom, onDate),
        or(isNull(leavePolicies.effectiveTo), gte(leavePolicies.effectiveTo, onDate)),
      ),
    )
    .orderBy(desc(leavePolicies.effectiveFrom))
    .limit(1);
  return row ?? null;
}

export async function listEmployeeLeaveBalances(employeeId: string, periodYear: number) {
  return db
    .select({
      id: employeeLeaveBalances.id,
      leavePolicyId: employeeLeaveBalances.leavePolicyId,
      periodYear: employeeLeaveBalances.periodYear,
      openingBalance: employeeLeaveBalances.openingBalance,
      accrued: employeeLeaveBalances.accrued,
      used: employeeLeaveBalances.used,
      adjusted: employeeLeaveBalances.adjusted,
      available: employeeLeaveBalances.available,
      policyName: leavePolicies.name,
      leaveTypeId: leaveTypes.id,
      leaveTypeName: leaveTypes.name,
      leaveTypeCode: leaveTypes.code,
      halfDayAllowed: leavePolicies.halfDayAllowed,
      requiresReason: leavePolicies.requiresReason,
      allowNegativeBalance: leavePolicies.allowNegativeBalance,
      sandwichPolicy: leavePolicies.sandwichPolicy,
      requiresAttachment: leavePolicies.requiresAttachment,
    })
    .from(employeeLeaveBalances)
    .innerJoin(leavePolicies, eq(employeeLeaveBalances.leavePolicyId, leavePolicies.id))
    .innerJoin(leaveTypes, eq(leavePolicies.leaveTypeId, leaveTypes.id))
    .where(
      and(
        eq(employeeLeaveBalances.employeeId, employeeId),
        eq(employeeLeaveBalances.periodYear, periodYear),
      ),
    )
    .orderBy(asc(leaveTypes.name));
}

export async function getEmployeeLeaveBalance(
  employeeId: string,
  leavePolicyId: string,
  periodYear: number,
) {
  const [row] = await db
    .select()
    .from(employeeLeaveBalances)
    .where(
      and(
        eq(employeeLeaveBalances.employeeId, employeeId),
        eq(employeeLeaveBalances.leavePolicyId, leavePolicyId),
        eq(employeeLeaveBalances.periodYear, periodYear),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function listLeaveRequests(filters: {
  employeeId?: string;
  visibleIds?: Set<string> | null;
  status?: string;
}) {
  const conditions = [];
  if (filters.employeeId) {
    conditions.push(eq(leaveRequests.employeeId, filters.employeeId));
  } else if (filters.visibleIds) {
    if (filters.visibleIds.size === 0) {
      return [];
    }
    conditions.push(inArray(leaveRequests.employeeId, [...filters.visibleIds]));
  }
  if (filters.status) {
    conditions.push(eq(leaveRequests.status, filters.status));
  }

  return db
    .select({
      id: leaveRequests.id,
      employeeId: leaveRequests.employeeId,
      leaveTypeId: leaveRequests.leaveTypeId,
      startDate: leaveRequests.startDate,
      endDate: leaveRequests.endDate,
      duration: leaveRequests.duration,
      isHalfDay: leaveRequests.isHalfDay,
      halfDayPeriod: leaveRequests.halfDayPeriod,
      reason: leaveRequests.reason,
      status: leaveRequests.status,
      reviewerId: leaveRequests.reviewerId,
      reviewedAt: leaveRequests.reviewedAt,
      reviewComment: leaveRequests.reviewComment,
      approvalStage: leaveRequests.approvalStage,
      attachmentFileName: leaveRequests.attachmentFileName,
      createdAt: leaveRequests.createdAt,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
      userId: employees.userId,
      departmentId: employees.departmentId,
      departmentName: departments.name,
      leaveTypeName: leaveTypes.name,
      leaveTypeCode: leaveTypes.code,
    })
    .from(leaveRequests)
    .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
    .innerJoin(leaveTypes, eq(leaveRequests.leaveTypeId, leaveTypes.id))
    .leftJoin(departments, eq(employees.departmentId, departments.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(leaveRequests.createdAt));
}

export async function getLeaveRequestById(id: string) {
  const [row] = await db
    .select()
    .from(leaveRequests)
    .where(eq(leaveRequests.id, id))
    .limit(1);
  return row ?? null;
}

export async function listOverlappingLeaveRequests(
  employeeId: string,
  startDate: string,
  endDate: string,
) {
  const rows = await db
    .select()
    .from(leaveRequests)
    .where(
      and(
        eq(leaveRequests.employeeId, employeeId),
        inArray(leaveRequests.status, ["PENDING", "PENDING_HR", "APPROVED"]),
      ),
    );
  return rows.filter(
    (row) => row.startDate <= endDate && startDate <= row.endDate,
  );
}

export async function listLeaveBlackouts(leavePolicyId?: string) {
  return db
    .select()
    .from(leaveBlackoutDates)
    .where(leavePolicyId ? eq(leaveBlackoutDates.leavePolicyId, leavePolicyId) : undefined)
    .orderBy(asc(leaveBlackoutDates.startDate));
}

export async function listHolidays(from?: string, to?: string) {
  const conditions = [];
  if (from) {
    conditions.push(gte(holidays.holidayDate, from));
  }
  if (to) {
    conditions.push(lte(holidays.holidayDate, to));
  }
  return db
    .select({
      id: holidays.id,
      name: holidays.name,
      holidayDate: holidays.holidayDate,
      scope: holidays.scope,
      departmentId: holidays.departmentId,
      officeId: holidays.officeId,
      isOptional: holidays.isOptional,
      departmentName: departments.name,
    })
    .from(holidays)
    .leftJoin(departments, eq(holidays.departmentId, departments.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(holidays.holidayDate));
}

export async function listLeaveTransactions(employeeId: string) {
  return db
    .select()
    .from(leaveBalanceTransactions)
    .where(eq(leaveBalanceTransactions.employeeId, employeeId))
    .orderBy(desc(leaveBalanceTransactions.createdAt))
    .limit(50);
}

export { listNotificationsForUser } from "@/db/queries/notifications";

export async function listApprovedLeaveInRange(
  from: string,
  to: string,
  visibleIds?: Set<string> | null,
) {
  if (visibleIds && visibleIds.size === 0) {
    return [];
  }
  const conditions = [
    eq(leaveRequests.status, "APPROVED"),
    lte(leaveRequests.startDate, to),
    gte(leaveRequests.endDate, from),
  ];
  if (visibleIds) {
    conditions.push(inArray(leaveRequests.employeeId, [...visibleIds]));
  }
  return db
    .select({
      id: leaveRequests.id,
      employeeId: leaveRequests.employeeId,
      startDate: leaveRequests.startDate,
      endDate: leaveRequests.endDate,
      leaveTypeId: leaveRequests.leaveTypeId,
      leaveTypeName: leaveTypes.name,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
      departmentId: employees.departmentId,
    })
    .from(leaveRequests)
    .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
    .innerJoin(leaveTypes, eq(leaveRequests.leaveTypeId, leaveTypes.id))
    .where(and(...conditions));
}
