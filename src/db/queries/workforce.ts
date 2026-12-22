import { and, asc, desc, eq, gte, inArray, isNull, lte, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  departments,
  employees,
  overtimeRequests,
  shiftAssignments,
  shiftRosterDays,
  shiftSwapRequests,
  shifts,
  timeEntries,
  timesheets,
} from "@/db/schema";

const targetEmployees = alias(employees, "target_employees");

export async function listShifts(activeOnly = false) {
  return db
    .select()
    .from(shifts)
    .where(activeOnly ? eq(shifts.isActive, true) : undefined)
    .orderBy(asc(shifts.name));
}

export async function getShiftById(id: string) {
  const [row] = await db.select().from(shifts).where(eq(shifts.id, id)).limit(1);
  return row ?? null;
}

export async function listShiftAssignments() {
  return db
    .select({
      id: shiftAssignments.id,
      shiftId: shiftAssignments.shiftId,
      employeeId: shiftAssignments.employeeId,
      departmentId: shiftAssignments.departmentId,
      effectiveFrom: shiftAssignments.effectiveFrom,
      effectiveTo: shiftAssignments.effectiveTo,
      shiftName: shifts.name,
      shiftCode: shifts.code,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
      departmentName: departments.name,
    })
    .from(shiftAssignments)
    .innerJoin(shifts, eq(shiftAssignments.shiftId, shifts.id))
    .leftJoin(employees, eq(shiftAssignments.employeeId, employees.id))
    .leftJoin(departments, eq(shiftAssignments.departmentId, departments.id))
    .orderBy(desc(shiftAssignments.effectiveFrom));
}

export async function listCoveringShiftAssignments(workDate: string) {
  return db
    .select()
    .from(shiftAssignments)
    .where(
      and(
        lte(shiftAssignments.effectiveFrom, workDate),
        or(
          isNull(shiftAssignments.effectiveTo),
          gte(shiftAssignments.effectiveTo, workDate),
        ),
      ),
    );
}

export async function getRosterDay(employeeId: string, workDate: string) {
  const [row] = await db
    .select()
    .from(shiftRosterDays)
    .where(
      and(
        eq(shiftRosterDays.employeeId, employeeId),
        eq(shiftRosterDays.workDate, workDate),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function listRosterDays(from: string, to: string, employeeIds?: string[]) {
  const conditions = [
    gte(shiftRosterDays.workDate, from),
    lte(shiftRosterDays.workDate, to),
  ];
  if (employeeIds) {
    if (employeeIds.length === 0) {
      return [];
    }
    conditions.push(inArray(shiftRosterDays.employeeId, employeeIds));
  }
  return db
    .select({
      id: shiftRosterDays.id,
      employeeId: shiftRosterDays.employeeId,
      workDate: shiftRosterDays.workDate,
      shiftId: shiftRosterDays.shiftId,
      notes: shiftRosterDays.notes,
      shiftName: shifts.name,
      shiftCode: shifts.code,
      startTime: shifts.startTime,
      endTime: shifts.endTime,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
    })
    .from(shiftRosterDays)
    .innerJoin(shifts, eq(shiftRosterDays.shiftId, shifts.id))
    .innerJoin(employees, eq(shiftRosterDays.employeeId, employees.id))
    .where(and(...conditions))
    .orderBy(asc(shiftRosterDays.workDate), asc(employees.firstName));
}

export async function listShiftSwapRequests(filters: {
  employeeId?: string;
  visibleIds?: Set<string> | null;
  status?: string;
}) {
  const conditions = [];
  if (filters.employeeId) {
    conditions.push(eq(shiftSwapRequests.requesterEmployeeId, filters.employeeId));
  } else if (filters.visibleIds) {
    if (filters.visibleIds.size === 0) {
      return [];
    }
    const ids = [...filters.visibleIds];
    conditions.push(
      or(
        inArray(shiftSwapRequests.requesterEmployeeId, ids),
        inArray(shiftSwapRequests.targetEmployeeId, ids),
      )!,
    );
  }
  if (filters.status) {
    conditions.push(eq(shiftSwapRequests.status, filters.status));
  }
  return db
    .select({
      id: shiftSwapRequests.id,
      requesterEmployeeId: shiftSwapRequests.requesterEmployeeId,
      targetEmployeeId: shiftSwapRequests.targetEmployeeId,
      requesterDate: shiftSwapRequests.requesterDate,
      targetDate: shiftSwapRequests.targetDate,
      reason: shiftSwapRequests.reason,
      status: shiftSwapRequests.status,
      reviewComment: shiftSwapRequests.reviewComment,
      createdAt: shiftSwapRequests.createdAt,
      requesterFirstName: employees.firstName,
      requesterLastName: employees.lastName,
      requesterCode: employees.employeeCode,
      targetFirstName: targetEmployees.firstName,
      targetLastName: targetEmployees.lastName,
      targetCode: targetEmployees.employeeCode,
    })
    .from(shiftSwapRequests)
    .innerJoin(employees, eq(shiftSwapRequests.requesterEmployeeId, employees.id))
    .innerJoin(
      targetEmployees,
      eq(shiftSwapRequests.targetEmployeeId, targetEmployees.id),
    )
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(shiftSwapRequests.createdAt));
}

export async function getShiftSwapRequestById(id: string) {
  const [row] = await db
    .select()
    .from(shiftSwapRequests)
    .where(eq(shiftSwapRequests.id, id))
    .limit(1);
  return row ?? null;
}

export async function listOvertimeRequests(filters: {
  employeeId?: string;
  visibleIds?: Set<string> | null;
  status?: string;
}) {
  const conditions = [];
  if (filters.employeeId) {
    conditions.push(eq(overtimeRequests.employeeId, filters.employeeId));
  } else if (filters.visibleIds) {
    if (filters.visibleIds.size === 0) {
      return [];
    }
    conditions.push(inArray(overtimeRequests.employeeId, [...filters.visibleIds]));
  }
  if (filters.status) {
    conditions.push(eq(overtimeRequests.status, filters.status));
  }
  return db
    .select({
      id: overtimeRequests.id,
      employeeId: overtimeRequests.employeeId,
      workDate: overtimeRequests.workDate,
      minutes: overtimeRequests.minutes,
      reason: overtimeRequests.reason,
      status: overtimeRequests.status,
      reviewComment: overtimeRequests.reviewComment,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
    })
    .from(overtimeRequests)
    .innerJoin(employees, eq(overtimeRequests.employeeId, employees.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(overtimeRequests.workDate));
}

export async function getOvertimeRequestById(id: string) {
  const [row] = await db
    .select()
    .from(overtimeRequests)
    .where(eq(overtimeRequests.id, id))
    .limit(1);
  return row ?? null;
}

export async function getTimesheet(
  employeeId: string,
  periodStart: string,
  periodEnd: string,
) {
  const [row] = await db
    .select()
    .from(timesheets)
    .where(
      and(
        eq(timesheets.employeeId, employeeId),
        eq(timesheets.periodStart, periodStart),
        eq(timesheets.periodEnd, periodEnd),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function getTimesheetById(id: string) {
  const [row] = await db.select().from(timesheets).where(eq(timesheets.id, id)).limit(1);
  return row ?? null;
}

export async function listTimesheets(filters: {
  employeeId?: string;
  visibleIds?: Set<string> | null;
  status?: string;
}) {
  const conditions = [];
  if (filters.employeeId) {
    conditions.push(eq(timesheets.employeeId, filters.employeeId));
  } else if (filters.visibleIds) {
    if (filters.visibleIds.size === 0) {
      return [];
    }
    conditions.push(inArray(timesheets.employeeId, [...filters.visibleIds]));
  }
  if (filters.status) {
    conditions.push(eq(timesheets.status, filters.status));
  }
  return db
    .select({
      id: timesheets.id,
      employeeId: timesheets.employeeId,
      periodStart: timesheets.periodStart,
      periodEnd: timesheets.periodEnd,
      status: timesheets.status,
      submittedAt: timesheets.submittedAt,
      reviewComment: timesheets.reviewComment,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
    })
    .from(timesheets)
    .innerJoin(employees, eq(timesheets.employeeId, employees.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(timesheets.periodStart));
}

export async function listTimeEntriesForPeriod(
  employeeId: string,
  from: Date,
  to: Date,
) {
  return db
    .select()
    .from(timeEntries)
    .where(
      and(
        eq(timeEntries.employeeId, employeeId),
        gte(timeEntries.startedAt, from),
        lte(timeEntries.startedAt, to),
      ),
    )
    .orderBy(asc(timeEntries.startedAt));
}

export async function findTimesheetLock(employeeId: string, startedAt: Date) {
  const workDate = startedAt.toISOString().slice(0, 10);
  const [row] = await db
    .select()
    .from(timesheets)
    .where(
      and(
        eq(timesheets.employeeId, employeeId),
        lte(timesheets.periodStart, workDate),
        gte(timesheets.periodEnd, workDate),
        inArray(timesheets.status, ["SUBMITTED", "APPROVED"]),
      ),
    )
    .limit(1);
  return row ?? null;
}
