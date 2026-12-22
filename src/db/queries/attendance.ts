import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lte,
  or,
  type SQL,
} from "drizzle-orm";
import { db } from "@/db";
import {
  attendanceBreaks,
  attendanceCorrectionRequests,
  attendancePolicies,
  attendanceRecords,
  attendanceSessions,
  departments,
  employeeAttendancePolicies,
  employees,
} from "@/db/schema";

export const ATTENDANCE_PAGE_SIZE = 20;

export async function getDefaultAttendancePolicy() {
  const [policy] = await db
    .select()
    .from(attendancePolicies)
    .where(eq(attendancePolicies.isDefault, true))
    .limit(1);
  return policy ?? null;
}

export async function getAttendancePolicyById(id: string) {
  const [policy] = await db
    .select()
    .from(attendancePolicies)
    .where(eq(attendancePolicies.id, id))
    .limit(1);
  return policy ?? null;
}

export async function listAttendancePolicies() {
  return db
    .select()
    .from(attendancePolicies)
    .orderBy(desc(attendancePolicies.isDefault), asc(attendancePolicies.name));
}

export async function listPolicyAssignments(policyId?: string) {
  const filters = policyId
    ? eq(employeeAttendancePolicies.policyId, policyId)
    : undefined;

  return db
    .select({
      id: employeeAttendancePolicies.id,
      employeeId: employeeAttendancePolicies.employeeId,
      policyId: employeeAttendancePolicies.policyId,
      effectiveFrom: employeeAttendancePolicies.effectiveFrom,
      effectiveTo: employeeAttendancePolicies.effectiveTo,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
      policyName: attendancePolicies.name,
    })
    .from(employeeAttendancePolicies)
    .innerJoin(employees, eq(employeeAttendancePolicies.employeeId, employees.id))
    .innerJoin(
      attendancePolicies,
      eq(employeeAttendancePolicies.policyId, attendancePolicies.id),
    )
    .where(filters)
    .orderBy(desc(employeeAttendancePolicies.effectiveFrom));
}

export async function listEmployeePolicyAssignments(employeeId: string) {
  return db
    .select()
    .from(employeeAttendancePolicies)
    .where(eq(employeeAttendancePolicies.employeeId, employeeId));
}

export async function getAttendancePolicyForEmployee(
  employeeId: string,
  workDate: string,
) {
  const [assignment] = await db
    .select({
      policy: attendancePolicies,
    })
    .from(employeeAttendancePolicies)
    .innerJoin(
      attendancePolicies,
      eq(employeeAttendancePolicies.policyId, attendancePolicies.id),
    )
    .where(
      and(
        eq(employeeAttendancePolicies.employeeId, employeeId),
        lte(employeeAttendancePolicies.effectiveFrom, workDate),
        or(
          isNull(employeeAttendancePolicies.effectiveTo),
          gte(employeeAttendancePolicies.effectiveTo, workDate),
        ),
      ),
    )
    .orderBy(desc(employeeAttendancePolicies.effectiveFrom))
    .limit(1);

  return assignment?.policy ?? (await getDefaultAttendancePolicy());
}

export async function getOpenAttendanceSession(employeeId: string) {
  const [session] = await db
    .select()
    .from(attendanceSessions)
    .where(
      and(
        eq(attendanceSessions.employeeId, employeeId),
        isNull(attendanceSessions.checkOutAt),
      ),
    )
    .limit(1);
  return session ?? null;
}

export async function getOpenAttendanceBreak(sessionId: string) {
  const [openBreak] = await db
    .select()
    .from(attendanceBreaks)
    .where(
      and(
        eq(attendanceBreaks.attendanceSessionId, sessionId),
        isNull(attendanceBreaks.endAt),
      ),
    )
    .limit(1);
  return openBreak ?? null;
}

export async function getAttendanceRecordForDate(
  employeeId: string,
  workDate: string,
) {
  const [record] = await db
    .select()
    .from(attendanceRecords)
    .where(
      and(
        eq(attendanceRecords.employeeId, employeeId),
        eq(attendanceRecords.workDate, workDate),
      ),
    )
    .limit(1);
  return record ?? null;
}

export async function getAttendanceRecordById(id: string) {
  const [record] = await db
    .select()
    .from(attendanceRecords)
    .where(eq(attendanceRecords.id, id))
    .limit(1);
  return record ?? null;
}

export async function listAttendanceSessions(recordId: string) {
  return db
    .select()
    .from(attendanceSessions)
    .where(eq(attendanceSessions.attendanceRecordId, recordId))
    .orderBy(attendanceSessions.checkInAt);
}

export async function listAttendanceBreaksForSessions(sessionIds: string[]) {
  if (sessionIds.length === 0) {
    return [];
  }

  return db
    .select()
    .from(attendanceBreaks)
    .where(inArray(attendanceBreaks.attendanceSessionId, sessionIds))
    .orderBy(asc(attendanceBreaks.startAt));
}

export async function listAttendanceHistory(employeeId: string, limit = 30) {
  return db
    .select()
    .from(attendanceRecords)
    .where(eq(attendanceRecords.employeeId, employeeId))
    .orderBy(desc(attendanceRecords.workDate))
    .limit(limit);
}

export async function listAttendanceRecordsForRange(
  employeeId: string,
  from: string,
  to: string,
) {
  return db
    .select()
    .from(attendanceRecords)
    .where(
      and(
        eq(attendanceRecords.employeeId, employeeId),
        gte(attendanceRecords.workDate, from),
        lte(attendanceRecords.workDate, to),
      ),
    )
    .orderBy(asc(attendanceRecords.workDate));
}

export async function getAttendanceDayDetail(
  employeeId: string,
  workDate: string,
) {
  const record = await getAttendanceRecordForDate(employeeId, workDate);
  const sessions = record ? await listAttendanceSessions(record.id) : [];
  const breaks = await listAttendanceBreaksForSessions(
    sessions.map((session) => session.id),
  );
  return { record, sessions, breaks };
}

export async function getTodayAttendanceSnapshot(employeeId: string) {
  const openSession = await getOpenAttendanceSession(employeeId);
  const provisionalDate = new Date().toISOString().slice(0, 10);
  const policy =
    (await getAttendancePolicyForEmployee(employeeId, provisionalDate)) ??
    (await getDefaultAttendancePolicy());

  if (!policy) {
    return null;
  }

  const { getLocalWorkDate } = await import("@/lib/attendance-dates");
  const workDate = getLocalWorkDate(new Date(), policy.timezone);
  const assignedPolicy =
    (await getAttendancePolicyForEmployee(employeeId, workDate)) ?? policy;
  const { resolveEmployeeShift, applyShiftToPolicy } = await import(
    "@/services/shifts/resolve"
  );
  const shift = await resolveEmployeeShift(employeeId, workDate);
  const record = await getAttendanceRecordForDate(employeeId, workDate);
  const sessions = record ? await listAttendanceSessions(record.id) : [];
  const breaks = await listAttendanceBreaksForSessions(
    sessions.map((session) => session.id),
  );
  const openBreak = openSession
    ? await getOpenAttendanceBreak(openSession.id)
    : null;

  return {
    policy: applyShiftToPolicy(assignedPolicy, shift),
    assignedPolicy,
    shift,
    workDate,
    record,
    sessions,
    breaks,
    openSession,
    openBreak,
  };
}

export type AttendanceAdminFilters = {
  q?: string;
  departmentId?: string;
  employeeId?: string;
  status?: string;
  date?: string;
  from?: string;
  to?: string;
  page?: number;
  visibleIds?: Set<string> | null;
  unpaged?: boolean;
};

export async function listAttendanceAdminRows(filters: AttendanceAdminFilters) {
  const page = filters.page ?? 1;
  const conditions: SQL[] = [];

  if (filters.visibleIds) {
    if (filters.visibleIds.size === 0) {
      return { rows: [], total: 0, page, pageSize: ATTENDANCE_PAGE_SIZE };
    }
    conditions.push(inArray(attendanceRecords.employeeId, [...filters.visibleIds]));
  }
  if (filters.employeeId) {
    conditions.push(eq(attendanceRecords.employeeId, filters.employeeId));
  }
  if (filters.departmentId) {
    conditions.push(eq(employees.departmentId, filters.departmentId));
  }
  if (filters.status) {
    conditions.push(eq(attendanceRecords.status, filters.status));
  }
  if (filters.date) {
    conditions.push(eq(attendanceRecords.workDate, filters.date));
  }
  if (filters.from) {
    conditions.push(gte(attendanceRecords.workDate, filters.from));
  }
  if (filters.to) {
    conditions.push(lte(attendanceRecords.workDate, filters.to));
  }
  if (filters.q) {
    const pattern = `%${filters.q}%`;
    conditions.push(
      or(
        ilike(employees.firstName, pattern),
        ilike(employees.lastName, pattern),
        ilike(employees.employeeCode, pattern),
      )!,
    );
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const [totalRow] = await db
    .select({ total: count() })
    .from(attendanceRecords)
    .innerJoin(employees, eq(attendanceRecords.employeeId, employees.id))
    .where(where);

  const query = db
    .select({
      id: attendanceRecords.id,
      employeeId: attendanceRecords.employeeId,
      workDate: attendanceRecords.workDate,
      status: attendanceRecords.status,
      firstCheckInAt: attendanceRecords.firstCheckInAt,
      lastCheckOutAt: attendanceRecords.lastCheckOutAt,
      totalWorkedMinutes: attendanceRecords.totalWorkedMinutes,
      totalBreakMinutes: attendanceRecords.totalBreakMinutes,
      lateByMinutes: attendanceRecords.lateByMinutes,
      earlyLeaveByMinutes: attendanceRecords.earlyLeaveByMinutes,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
      departmentName: departments.name,
    })
    .from(attendanceRecords)
    .innerJoin(employees, eq(attendanceRecords.employeeId, employees.id))
    .leftJoin(departments, eq(employees.departmentId, departments.id))
    .where(where)
    .orderBy(desc(attendanceRecords.workDate), asc(employees.employeeCode));

  const rows = filters.unpaged
    ? await query
    : await query
        .limit(ATTENDANCE_PAGE_SIZE)
        .offset((page - 1) * ATTENDANCE_PAGE_SIZE);

  return {
    rows,
    total: totalRow?.total ?? 0,
    page,
    pageSize: ATTENDANCE_PAGE_SIZE,
  };
}

export async function listEmployeesForAttendanceScope(
  visibleIds?: Set<string> | null,
  departmentId?: string,
) {
  const conditions: SQL[] = [];
  if (visibleIds) {
    if (visibleIds.size === 0) {
      return [];
    }
    conditions.push(inArray(employees.id, [...visibleIds]));
  }
  if (departmentId) {
    conditions.push(eq(employees.departmentId, departmentId));
  }

  return db
    .select({
      id: employees.id,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
      departmentId: employees.departmentId,
      departmentName: departments.name,
      employmentStatus: employees.employmentStatus,
    })
    .from(employees)
    .leftJoin(departments, eq(employees.departmentId, departments.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(employees.employeeCode));
}

export async function listAttendanceRecordsForEmployeesOnDate(
  employeeIds: string[],
  workDate: string,
) {
  if (employeeIds.length === 0) {
    return [];
  }

  return db
    .select()
    .from(attendanceRecords)
    .where(
      and(
        inArray(attendanceRecords.employeeId, employeeIds),
        eq(attendanceRecords.workDate, workDate),
      ),
    );
}

export async function getCorrectionRequestById(id: string) {
  const [row] = await db
    .select()
    .from(attendanceCorrectionRequests)
    .where(eq(attendanceCorrectionRequests.id, id))
    .limit(1);
  return row ?? null;
}

export async function listCorrectionRequests(filters: {
  employeeId?: string;
  visibleIds?: Set<string> | null;
  status?: string;
  includeOwnEmployeeId?: string | null;
}) {
  const conditions: SQL[] = [];

  if (filters.status) {
    conditions.push(eq(attendanceCorrectionRequests.status, filters.status));
  }

  if (filters.employeeId) {
    conditions.push(eq(attendanceCorrectionRequests.employeeId, filters.employeeId));
  } else if (filters.visibleIds) {
    const ids = new Set(filters.visibleIds);
    if (filters.includeOwnEmployeeId) {
      ids.add(filters.includeOwnEmployeeId);
    }
    if (ids.size === 0) {
      return [];
    }
    conditions.push(inArray(attendanceCorrectionRequests.employeeId, [...ids]));
  }

  return db
    .select({
      id: attendanceCorrectionRequests.id,
      employeeId: attendanceCorrectionRequests.employeeId,
      attendanceRecordId: attendanceCorrectionRequests.attendanceRecordId,
      workDate: attendanceCorrectionRequests.workDate,
      requestedCheckInAt: attendanceCorrectionRequests.requestedCheckInAt,
      requestedCheckOutAt: attendanceCorrectionRequests.requestedCheckOutAt,
      reason: attendanceCorrectionRequests.reason,
      status: attendanceCorrectionRequests.status,
      reviewerId: attendanceCorrectionRequests.reviewerId,
      reviewedAt: attendanceCorrectionRequests.reviewedAt,
      reviewComment: attendanceCorrectionRequests.reviewComment,
      approvalStage: attendanceCorrectionRequests.approvalStage,
      attachmentFileName: attendanceCorrectionRequests.attachmentFileName,
      createdAt: attendanceCorrectionRequests.createdAt,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
      userId: employees.userId,
    })
    .from(attendanceCorrectionRequests)
    .innerJoin(
      employees,
      eq(attendanceCorrectionRequests.employeeId, employees.id),
    )
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(attendanceCorrectionRequests.createdAt));
}

export async function listEmployeesInDepartment(departmentId: string) {
  return db
    .select({
      id: employees.id,
      joiningDate: employees.joiningDate,
    })
    .from(employees)
    .where(eq(employees.departmentId, departmentId));
}
