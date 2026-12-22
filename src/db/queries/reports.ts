import { and, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  attendanceRecords,
  departments,
  employeeLeaveBalances,
  employees,
  issues,
  leavePolicies,
  leaveRequests,
  leaveTypes,
  projects,
  sprints,
  timeEntries,
  user,
  workflowStatuses,
} from "@/db/schema";

function employeeScope(visibleIds?: Set<string> | null) {
  if (!visibleIds) {
    return undefined;
  }
  if (visibleIds.size === 0) {
    return sql`false`;
  }
  return inArray(employees.id, [...visibleIds]);
}

export async function listHeadcountRows(filters: {
  departmentId?: string;
  visibleIds?: Set<string> | null;
}) {
  const conditions = [];
  const scope = employeeScope(filters.visibleIds);
  if (scope) conditions.push(scope);
  if (filters.departmentId) conditions.push(eq(employees.departmentId, filters.departmentId));

  return db
    .select({
      departmentName: departments.name,
      status: employees.employmentStatus,
      count: sql<number>`count(*)::int`,
    })
    .from(employees)
    .leftJoin(departments, eq(employees.departmentId, departments.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .groupBy(departments.name, employees.employmentStatus);
}

export async function listAttendanceReportRows(filters: {
  from?: string;
  to?: string;
  departmentId?: string;
  visibleIds?: Set<string> | null;
}) {
  const conditions = [];
  const scope = employeeScope(filters.visibleIds);
  if (scope) conditions.push(scope);
  if (filters.departmentId) conditions.push(eq(employees.departmentId, filters.departmentId));
  if (filters.from) conditions.push(gte(attendanceRecords.workDate, filters.from));
  if (filters.to) conditions.push(lte(attendanceRecords.workDate, filters.to));

  return db
    .select({
      id: attendanceRecords.id,
      employeeId: employees.id,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
      departmentName: departments.name,
      workDate: attendanceRecords.workDate,
      status: attendanceRecords.status,
      lateByMinutes: attendanceRecords.lateByMinutes,
      earlyLeaveByMinutes: attendanceRecords.earlyLeaveByMinutes,
      totalWorkedMinutes: attendanceRecords.totalWorkedMinutes,
    })
    .from(attendanceRecords)
    .innerJoin(employees, eq(attendanceRecords.employeeId, employees.id))
    .leftJoin(departments, eq(employees.departmentId, departments.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined);
}

export async function listLeaveReportRows(filters: {
  departmentId?: string;
  visibleIds?: Set<string> | null;
}) {
  const conditions = [];
  const scope = employeeScope(filters.visibleIds);
  if (scope) conditions.push(scope);
  if (filters.departmentId) conditions.push(eq(employees.departmentId, filters.departmentId));

  const balances = await db
    .select({
      employeeId: employees.id,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
      departmentName: departments.name,
      leaveTypeName: leaveTypes.name,
      openingBalance: employeeLeaveBalances.openingBalance,
      accrued: employeeLeaveBalances.accrued,
      used: employeeLeaveBalances.used,
      adjusted: employeeLeaveBalances.adjusted,
      periodYear: employeeLeaveBalances.periodYear,
    })
    .from(employeeLeaveBalances)
    .innerJoin(employees, eq(employeeLeaveBalances.employeeId, employees.id))
    .innerJoin(leavePolicies, eq(employeeLeaveBalances.leavePolicyId, leavePolicies.id))
    .innerJoin(leaveTypes, eq(leavePolicies.leaveTypeId, leaveTypes.id))
    .leftJoin(departments, eq(employees.departmentId, departments.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined);

  const usageConditions = [eq(leaveRequests.status, "APPROVED")];
  if (scope) usageConditions.push(scope);
  if (filters.departmentId) usageConditions.push(eq(employees.departmentId, filters.departmentId));

  const usage = await db
    .select({
      employeeId: employees.id,
      days: sql<number>`coalesce(sum(${leaveRequests.duration}), 0)::float`,
    })
    .from(leaveRequests)
    .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
    .where(and(...usageConditions))
    .groupBy(employees.id);

  return { balances, usage };
}

export async function listIssueReportRows(filters: {
  projectId?: string;
  projectIds?: string[];
}) {
  const conditions = [isNull(projects.archivedAt)];
  if (filters.projectId) conditions.push(eq(issues.projectId, filters.projectId));
  if (filters.projectIds) {
    if (filters.projectIds.length === 0) return [];
    conditions.push(inArray(issues.projectId, filters.projectIds));
  }

  return db
    .select({
      id: issues.id,
      issueKey: issues.issueKey,
      title: issues.title,
      projectId: issues.projectId,
      projectName: projects.name,
      statusName: workflowStatuses.name,
      statusCategory: workflowStatuses.category,
      assigneeName: user.name,
      isBlocked: issues.isBlocked,
      dueDate: issues.dueDate,
      estimateMinutes: issues.estimateMinutes,
      storyPoints: issues.storyPoints,
    })
    .from(issues)
    .innerJoin(projects, eq(issues.projectId, projects.id))
    .innerJoin(workflowStatuses, eq(issues.statusId, workflowStatuses.id))
    .leftJoin(user, eq(issues.assigneeId, user.id))
    .where(and(...conditions));
}

export async function listVelocityRows(filters: { projectId?: string; projectIds?: string[] }) {
  const conditions = [eq(sprints.status, "COMPLETED")];
  if (filters.projectId) conditions.push(eq(sprints.projectId, filters.projectId));
  if (filters.projectIds) {
    if (filters.projectIds.length === 0) return [];
    conditions.push(inArray(sprints.projectId, filters.projectIds));
  }

  return db
    .select({
      id: sprints.id,
      name: sprints.name,
      projectName: projects.name,
      committedPoints: sprints.committedPoints,
      completedPoints: sprints.completedPoints,
      completedAt: sprints.completedAt,
    })
    .from(sprints)
    .innerJoin(projects, eq(sprints.projectId, projects.id))
    .where(and(...conditions));
}

export async function listTimeReportRows(filters: {
  from?: Date;
  to?: Date;
  projectId?: string;
  projectIds?: string[];
  visibleIds?: Set<string> | null;
}) {
  const conditions = [eq(timeEntries.status, "COMPLETED")];
  if (filters.projectId) conditions.push(eq(issues.projectId, filters.projectId));
  if (filters.projectIds) {
    if (filters.projectIds.length === 0) return [];
    conditions.push(inArray(issues.projectId, filters.projectIds));
  }
  if (filters.visibleIds) {
    if (filters.visibleIds.size === 0) return [];
    conditions.push(inArray(timeEntries.employeeId, [...filters.visibleIds]));
  }
  if (filters.from) conditions.push(gte(timeEntries.startedAt, filters.from));
  if (filters.to) conditions.push(lte(timeEntries.startedAt, filters.to));

  return db
    .select({
      employeeId: employees.id,
      employeeCode: employees.employeeCode,
      employeeName: user.name,
      projectName: projects.name,
      issueId: issues.id,
      issueKey: issues.issueKey,
      issueTitle: issues.title,
      estimateMinutes: issues.estimateMinutes,
      durationMinutes: timeEntries.durationMinutes,
    })
    .from(timeEntries)
    .innerJoin(employees, eq(timeEntries.employeeId, employees.id))
    .innerJoin(user, eq(employees.userId, user.id))
    .innerJoin(issues, eq(timeEntries.issueId, issues.id))
    .innerJoin(projects, eq(issues.projectId, projects.id))
    .where(and(...conditions));
}
