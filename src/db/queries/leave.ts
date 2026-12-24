import { and, asc, desc, eq, gte, inArray, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  employeeLeaveBalances,
  employees,
  holidays,
  leavePolicies,
  leaveRequests,
  leaveTypes,
  permissions,
  rolePermissions,
  userRoles,
} from "@/db/schema";

export async function listLeaveTypesWithPolicy() {
  return db
    .select({
      id: leaveTypes.id,
      name: leaveTypes.name,
      code: leaveTypes.code,
      description: leaveTypes.description,
      isPaid: leaveTypes.isPaid,
      requiresApproval: leaveTypes.requiresApproval,
      policyId: leavePolicies.id,
      annualAllowance: leavePolicies.annualAllowance,
      halfDayAllowed: leavePolicies.halfDayAllowed,
      requiresReason: leavePolicies.requiresReason,
      allowNegativeBalance: leavePolicies.allowNegativeBalance,
    })
    .from(leaveTypes)
    .innerJoin(leavePolicies, eq(leavePolicies.leaveTypeId, leaveTypes.id))
    .where(eq(leaveTypes.isActive, true))
    .orderBy(asc(leaveTypes.name));
}

export async function getLeaveTypeWithPolicy(leaveTypeId: string) {
  const [row] = await db
    .select({
      id: leaveTypes.id,
      name: leaveTypes.name,
      code: leaveTypes.code,
      isPaid: leaveTypes.isPaid,
      requiresApproval: leaveTypes.requiresApproval,
      policyId: leavePolicies.id,
      annualAllowance: leavePolicies.annualAllowance,
      halfDayAllowed: leavePolicies.halfDayAllowed,
      requiresReason: leavePolicies.requiresReason,
      allowNegativeBalance: leavePolicies.allowNegativeBalance,
    })
    .from(leaveTypes)
    .innerJoin(leavePolicies, eq(leavePolicies.leaveTypeId, leaveTypes.id))
    .where(and(eq(leaveTypes.id, leaveTypeId), eq(leaveTypes.isActive, true)))
    .limit(1);
  return row ?? null;
}

export async function listHolidays() {
  return db.select().from(holidays).orderBy(asc(holidays.holidayDate));
}

export async function listHolidayDates() {
  const rows = await listHolidays();
  return rows.filter((row) => !row.isOptional).map((row) => row.holidayDate);
}

export async function listEmployeeLeaveBalances(employeeId: string, year: number) {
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
      leaveTypeId: leaveTypes.id,
      leaveTypeName: leaveTypes.name,
      leaveTypeCode: leaveTypes.code,
      isPaid: leaveTypes.isPaid,
    })
    .from(employeeLeaveBalances)
    .innerJoin(leavePolicies, eq(employeeLeaveBalances.leavePolicyId, leavePolicies.id))
    .innerJoin(leaveTypes, eq(leavePolicies.leaveTypeId, leaveTypes.id))
    .where(
      and(
        eq(employeeLeaveBalances.employeeId, employeeId),
        eq(employeeLeaveBalances.periodYear, year),
        eq(leaveTypes.isActive, true),
      ),
    )
    .orderBy(asc(leaveTypes.name));
}

export async function getEmployeeLeaveBalance(
  employeeId: string,
  policyId: string,
  year: number,
) {
  const [row] = await db
    .select()
    .from(employeeLeaveBalances)
    .where(
      and(
        eq(employeeLeaveBalances.employeeId, employeeId),
        eq(employeeLeaveBalances.leavePolicyId, policyId),
        eq(employeeLeaveBalances.periodYear, year),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function listLeaveRequestsForEmployee(employeeId: string) {
  return db
    .select({
      id: leaveRequests.id,
      employeeId: leaveRequests.employeeId,
      leaveTypeId: leaveRequests.leaveTypeId,
      leaveTypeName: leaveTypes.name,
      startDate: leaveRequests.startDate,
      endDate: leaveRequests.endDate,
      duration: leaveRequests.duration,
      isHalfDay: leaveRequests.isHalfDay,
      reason: leaveRequests.reason,
      status: leaveRequests.status,
      reviewComment: leaveRequests.reviewComment,
      createdAt: leaveRequests.createdAt,
    })
    .from(leaveRequests)
    .innerJoin(leaveTypes, eq(leaveRequests.leaveTypeId, leaveTypes.id))
    .where(eq(leaveRequests.employeeId, employeeId))
    .orderBy(desc(leaveRequests.createdAt));
}

export async function listLeaveRequests(filters?: {
  statuses?: string[];
  employeeIds?: string[];
}) {
  const conditions = [];
  if (filters?.statuses?.length) {
    conditions.push(inArray(leaveRequests.status, filters.statuses));
  }
  if (filters?.employeeIds) {
    if (filters.employeeIds.length === 0) {
      return [];
    }
    conditions.push(inArray(leaveRequests.employeeId, filters.employeeIds));
  }

  return db
    .select({
      id: leaveRequests.id,
      employeeId: leaveRequests.employeeId,
      userId: employees.userId,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
      managerId: employees.managerId,
      leaveTypeId: leaveRequests.leaveTypeId,
      leaveTypeName: leaveTypes.name,
      startDate: leaveRequests.startDate,
      endDate: leaveRequests.endDate,
      duration: leaveRequests.duration,
      isHalfDay: leaveRequests.isHalfDay,
      reason: leaveRequests.reason,
      status: leaveRequests.status,
      reviewComment: leaveRequests.reviewComment,
      createdAt: leaveRequests.createdAt,
    })
    .from(leaveRequests)
    .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
    .innerJoin(leaveTypes, eq(leaveRequests.leaveTypeId, leaveTypes.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(leaveRequests.createdAt));
}

export async function getLeaveRequest(id: string) {
  const [row] = await db
    .select()
    .from(leaveRequests)
    .where(eq(leaveRequests.id, id))
    .limit(1);
  return row ?? null;
}

export async function listOverlappingLeaveRequests(input: {
  employeeId: string;
  startDate: string;
  endDate: string;
  excludeId?: string;
}) {
  const rows = await db
    .select({
      id: leaveRequests.id,
      startDate: leaveRequests.startDate,
      endDate: leaveRequests.endDate,
      status: leaveRequests.status,
    })
    .from(leaveRequests)
    .where(
      and(
        eq(leaveRequests.employeeId, input.employeeId),
        inArray(leaveRequests.status, ["PENDING", "APPROVED"]),
        lte(leaveRequests.startDate, input.endDate),
        gte(leaveRequests.endDate, input.startDate),
      ),
    );
  return rows.filter((row) => row.id !== input.excludeId);
}

export async function listApprovedLeaveInRange(startDate: string, endDate: string) {
  return db
    .select({
      id: leaveRequests.id,
      employeeId: leaveRequests.employeeId,
      firstName: employees.firstName,
      lastName: employees.lastName,
      leaveTypeName: leaveTypes.name,
      startDate: leaveRequests.startDate,
      endDate: leaveRequests.endDate,
      duration: leaveRequests.duration,
      isHalfDay: leaveRequests.isHalfDay,
    })
    .from(leaveRequests)
    .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
    .innerJoin(leaveTypes, eq(leaveRequests.leaveTypeId, leaveTypes.id))
    .where(
      and(
        eq(leaveRequests.status, "APPROVED"),
        lte(leaveRequests.startDate, endDate),
        gte(leaveRequests.endDate, startDate),
      ),
    )
    .orderBy(asc(leaveRequests.startDate), asc(employees.firstName));
}

export async function listDirectReportIds(managerEmployeeId: string) {
  const rows = await db
    .select({ id: employees.id })
    .from(employees)
    .where(eq(employees.managerId, managerEmployeeId));
  return rows.map((row) => row.id);
}

export async function listLeaveAdminUserIds() {
  const rows = await db
    .select({ userId: userRoles.userId })
    .from(userRoles)
    .innerJoin(rolePermissions, eq(userRoles.roleId, rolePermissions.roleId))
    .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
    .where(or(eq(permissions.key, "employees.manage"), eq(permissions.key, "settings.manage")));
  return [...new Set(rows.map((row) => row.userId))];
}

export async function listActiveEmployeeIds() {
  const rows = await db
    .select({ id: employees.id })
    .from(employees)
    .where(inArray(employees.employmentStatus, ["ACTIVE", "ON_LEAVE"]));
  return rows.map((row) => row.id);
}

export async function pendingLeaveDuration(
  employeeId: string,
  leaveTypeId: string,
  excludeId?: string,
) {
  const rows = await db
    .select({
      id: leaveRequests.id,
      duration: leaveRequests.duration,
    })
    .from(leaveRequests)
    .where(
      and(
        eq(leaveRequests.employeeId, employeeId),
        eq(leaveRequests.leaveTypeId, leaveTypeId),
        eq(leaveRequests.status, "PENDING"),
      ),
    );
  return rows
    .filter((row) => row.id !== excludeId)
    .reduce((total, row) => total + Number(row.duration), 0);
}

export async function listPendingLeaveDurations(employeeId: string) {
  const rows = await db
    .select({
      leaveTypeId: leaveRequests.leaveTypeId,
      duration: sql<number>`coalesce(sum(${leaveRequests.duration}), 0)`,
    })
    .from(leaveRequests)
    .where(
      and(eq(leaveRequests.employeeId, employeeId), eq(leaveRequests.status, "PENDING")),
    )
    .groupBy(leaveRequests.leaveTypeId);
  return new Map(rows.map((row) => [row.leaveTypeId, Number(row.duration)]));
}

export async function getHolidayByDate(holidayDate: string) {
  const [row] = await db
    .select()
    .from(holidays)
    .where(eq(holidays.holidayDate, holidayDate))
    .limit(1);
  return row ?? null;
}
