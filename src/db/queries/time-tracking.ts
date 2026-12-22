import { and, asc, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  employees,
  issues,
  projects,
  timeEntries,
  user,
} from "@/db/schema";

export type TimeEntryRow = {
  id: string;
  employeeId: string;
  employeeUserId: string;
  employeeName: string;
  employeeCode: string;
  issueId: string;
  issueKey: string;
  issueTitle: string;
  projectId: string;
  projectName: string;
  estimateMinutes: number | null;
  startedAt: Date;
  endedAt: Date | null;
  durationMinutes: number | null;
  description: string | null;
  source: string;
  status: string;
};

const timeEntrySelect = {
  id: timeEntries.id,
  employeeId: timeEntries.employeeId,
  employeeUserId: employees.userId,
  employeeName: user.name,
  employeeCode: employees.employeeCode,
  issueId: timeEntries.issueId,
  issueKey: issues.issueKey,
  issueTitle: issues.title,
  projectId: issues.projectId,
  projectName: projects.name,
  estimateMinutes: issues.estimateMinutes,
  startedAt: timeEntries.startedAt,
  endedAt: timeEntries.endedAt,
  durationMinutes: timeEntries.durationMinutes,
  description: timeEntries.description,
  source: timeEntries.source,
  status: timeEntries.status,
  billable: timeEntries.billable,
  timesheetId: timeEntries.timesheetId,
};

export async function getRunningTimeEntry(employeeId: string) {
  const [row] = await db
    .select(timeEntrySelect)
    .from(timeEntries)
    .innerJoin(employees, eq(timeEntries.employeeId, employees.id))
    .innerJoin(user, eq(employees.userId, user.id))
    .innerJoin(issues, eq(timeEntries.issueId, issues.id))
    .innerJoin(projects, eq(issues.projectId, projects.id))
    .where(and(eq(timeEntries.employeeId, employeeId), eq(timeEntries.status, "RUNNING")))
    .limit(1);
  return row ?? null;
}

export async function getTimeEntryById(id: string) {
  const [row] = await db
    .select(timeEntrySelect)
    .from(timeEntries)
    .innerJoin(employees, eq(timeEntries.employeeId, employees.id))
    .innerJoin(user, eq(employees.userId, user.id))
    .innerJoin(issues, eq(timeEntries.issueId, issues.id))
    .innerJoin(projects, eq(issues.projectId, projects.id))
    .where(eq(timeEntries.id, id))
    .limit(1);
  return row ?? null;
}

export async function listTimeEntries(filters: {
  employeeId?: string;
  employeeIds?: string[] | null;
  issueId?: string;
  projectId?: string;
  from?: Date;
  to?: Date;
  includeVoided?: boolean;
}) {
  const conditions = [];
  if (filters.employeeId) {
    conditions.push(eq(timeEntries.employeeId, filters.employeeId));
  }
  if (filters.employeeIds) {
    if (filters.employeeIds.length === 0) {
      return [];
    }
    conditions.push(inArray(timeEntries.employeeId, filters.employeeIds));
  }
  if (filters.issueId) {
    conditions.push(eq(timeEntries.issueId, filters.issueId));
  }
  if (filters.projectId) {
    conditions.push(eq(issues.projectId, filters.projectId));
  }
  if (filters.from) {
    conditions.push(gte(timeEntries.startedAt, filters.from));
  }
  if (filters.to) {
    conditions.push(lte(timeEntries.startedAt, filters.to));
  }
  if (!filters.includeVoided) {
    conditions.push(sql`${timeEntries.status} <> 'VOIDED'`);
  }

  return db
    .select(timeEntrySelect)
    .from(timeEntries)
    .innerJoin(employees, eq(timeEntries.employeeId, employees.id))
    .innerJoin(user, eq(employees.userId, user.id))
    .innerJoin(issues, eq(timeEntries.issueId, issues.id))
    .innerJoin(projects, eq(issues.projectId, projects.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(timeEntries.startedAt));
}

export async function listTrackableIssues(userId: string) {
  return db
    .select({
      id: issues.id,
      issueKey: issues.issueKey,
      title: issues.title,
      projectId: issues.projectId,
      projectName: projects.name,
    })
    .from(issues)
    .innerJoin(projects, eq(issues.projectId, projects.id))
    .where(eq(issues.assigneeId, userId))
    .orderBy(asc(issues.issueKey));
}

export async function listIssuesForTimeReports(projectIds: string[]) {
  if (projectIds.length === 0) {
    return [];
  }

  return db
    .select({
      id: issues.id,
      issueKey: issues.issueKey,
      title: issues.title,
      projectId: issues.projectId,
    })
    .from(issues)
    .where(inArray(issues.projectId, projectIds))
    .orderBy(asc(issues.issueKey));
}
