import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  attendancePolicies,
  attendanceRecords,
  attendanceSessions,
  employees,
} from "@/db/schema";

export async function getDefaultAttendancePolicy() {
  const [row] = await db
    .select()
    .from(attendancePolicies)
    .where(eq(attendancePolicies.isDefault, true))
    .limit(1);
  return row ?? null;
}

export async function getOpenAttendanceSession(employeeId: string) {
  const [row] = await db
    .select()
    .from(attendanceSessions)
    .where(
      and(eq(attendanceSessions.employeeId, employeeId), isNull(attendanceSessions.checkOutAt)),
    )
    .limit(1);
  return row ?? null;
}

export async function getAttendanceRecord(employeeId: string, workDate: string) {
  const [row] = await db
    .select()
    .from(attendanceRecords)
    .where(
      and(eq(attendanceRecords.employeeId, employeeId), eq(attendanceRecords.workDate, workDate)),
    )
    .limit(1);
  return row ?? null;
}

export async function listAttendanceRecords(employeeId: string, limit = 14) {
  return db
    .select()
    .from(attendanceRecords)
    .where(eq(attendanceRecords.employeeId, employeeId))
    .orderBy(desc(attendanceRecords.workDate))
    .limit(limit);
}

export async function listTeamAttendanceForDate(workDate: string) {
  const people = await db
    .select({
      employeeId: employees.id,
      userId: employees.userId,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employeeCode: employees.employeeCode,
    })
    .from(employees)
    .where(inArray(employees.employmentStatus, ["ACTIVE", "ON_LEAVE"]));

  const records = await db
    .select()
    .from(attendanceRecords)
    .where(eq(attendanceRecords.workDate, workDate));
  const recordByEmployee = new Map(records.map((row) => [row.employeeId, row]));

  const openSessions = await db
    .select({
      employeeId: attendanceSessions.employeeId,
      checkInAt: attendanceSessions.checkInAt,
    })
    .from(attendanceSessions)
    .where(isNull(attendanceSessions.checkOutAt));
  const openByEmployee = new Map(openSessions.map((row) => [row.employeeId, row]));

  return people
    .map((person) => {
      const record = recordByEmployee.get(person.employeeId) ?? null;
      const open = openByEmployee.get(person.employeeId) ?? null;
      return {
        ...person,
        name: `${person.firstName} ${person.lastName}`.trim(),
        status: record?.status ?? "PENDING",
        checkedIn: Boolean(open),
        firstCheckInAt: record?.firstCheckInAt ?? open?.checkInAt ?? null,
        lastCheckOutAt: record?.lastCheckOutAt ?? null,
        totalWorkedMinutes: record?.totalWorkedMinutes ?? 0,
        lateByMinutes: record?.lateByMinutes ?? 0,
      };
    })
    .sort((left, right) => left.name.localeCompare(right.name));
}
