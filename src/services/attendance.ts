import { eq } from "drizzle-orm";
import { db } from "@/db";
import { attendancePolicies, attendanceRecords, attendanceSessions } from "@/db/schema";
import {
  getAttendanceRecord,
  getDefaultAttendancePolicy,
  getOpenAttendanceSession,
} from "@/db/queries/attendance";
import { getEmployeeByUserId } from "@/db/queries/employees";
import {
  DEFAULT_GRACE_MINUTES,
  DEFAULT_REQUIRED_WORK_MINUTES,
  DEFAULT_WORK_END,
  DEFAULT_WORK_START,
  lateByMinutes,
  minutesBetween,
} from "@/lib/attendance";
import { writeAuditLog } from "@/lib/audit";
import { getLocalWorkDate } from "@/lib/dates";
import { getOrganizationTimezone } from "@/lib/organization";

export async function ensureDefaultAttendancePolicy() {
  const existing = await getDefaultAttendancePolicy();
  if (existing) {
    return existing;
  }

  const timezone = await getOrganizationTimezone();
  const [created] = await db
    .insert(attendancePolicies)
    .values({
      name: "Default",
      timezone,
      workStartTime: DEFAULT_WORK_START,
      workEndTime: DEFAULT_WORK_END,
      gracePeriodMinutes: DEFAULT_GRACE_MINUTES,
      requiredWorkMinutes: DEFAULT_REQUIRED_WORK_MINUTES,
      isDefault: true,
    })
    .returning();
  return created;
}

export async function getAttendanceSnapshot(userId: string) {
  const employee = await getEmployeeByUserId(userId);
  if (!employee) {
    return null;
  }

  const timezone = await getOrganizationTimezone();
  const workDate = getLocalWorkDate(new Date(), timezone);
  const [record, openSession] = await Promise.all([
    getAttendanceRecord(employee.id, workDate),
    getOpenAttendanceSession(employee.id),
  ]);

  return {
    employeeId: employee.id,
    workDate,
    timezone,
    checkedIn: Boolean(openSession),
    checkInAt: openSession?.checkInAt ?? record?.firstCheckInAt ?? null,
    checkOutAt: openSession ? null : (record?.lastCheckOutAt ?? null),
    status: record?.status ?? "PENDING",
    totalWorkedMinutes: record?.totalWorkedMinutes ?? 0,
    lateByMinutes: record?.lateByMinutes ?? 0,
  };
}

export async function checkInEmployee(userId: string) {
  const employee = await getEmployeeByUserId(userId);
  if (!employee) {
    throw new Error("No employee profile is linked to this account.");
  }
  if (employee.employmentStatus !== "ACTIVE" && employee.employmentStatus !== "ON_LEAVE") {
    throw new Error("This account cannot check in.");
  }

  const openSession = await getOpenAttendanceSession(employee.id);
  if (openSession) {
    throw new Error("You are already checked in.");
  }

  const policy = await ensureDefaultAttendancePolicy();
  const timezone = policy.timezone || (await getOrganizationTimezone());
  const now = new Date();
  const workDate = getLocalWorkDate(now, timezone);
  const existing = await getAttendanceRecord(employee.id, workDate);
  const late = lateByMinutes({
    checkInAt: now,
    timezone,
    workStartTime: String(policy.workStartTime),
    gracePeriodMinutes: policy.gracePeriodMinutes,
  });

  const recordId = await db.transaction(async (tx) => {
    let attendanceRecordId = existing?.id;
    if (!attendanceRecordId) {
      const [created] = await tx
        .insert(attendanceRecords)
        .values({
          employeeId: employee.id,
          workDate,
          policyId: policy.id,
          status: "PENDING",
          firstCheckInAt: now,
          lateByMinutes: late,
          source: "WEB",
        })
        .returning({ id: attendanceRecords.id });
      attendanceRecordId = created.id;
    } else {
      await tx
        .update(attendanceRecords)
        .set({
          status: "PENDING",
          firstCheckInAt: existing.firstCheckInAt ?? now,
          lastCheckOutAt: null,
          lateByMinutes: existing.firstCheckInAt ? existing.lateByMinutes : late,
          updatedAt: now,
        })
        .where(eq(attendanceRecords.id, attendanceRecordId));
    }

    await tx.insert(attendanceSessions).values({
      attendanceRecordId,
      employeeId: employee.id,
      checkInAt: now,
      checkInSource: "WEB",
    });

    return attendanceRecordId;
  });

  await writeAuditLog({
    actorId: userId,
    action: "attendance.checked_in",
    entityType: "attendance_record",
    entityId: recordId,
    afterData: { workDate, checkInAt: now.toISOString() },
  });

  return { workDate };
}

export async function checkOutEmployee(userId: string) {
  const employee = await getEmployeeByUserId(userId);
  if (!employee) {
    throw new Error("No employee profile is linked to this account.");
  }

  const openSession = await getOpenAttendanceSession(employee.id);
  if (!openSession) {
    throw new Error("You are not checked in.");
  }

  const [record] = await db
    .select()
    .from(attendanceRecords)
    .where(eq(attendanceRecords.id, openSession.attendanceRecordId))
    .limit(1);
  if (!record) {
    throw new Error("No attendance record was found for this session.");
  }

  const now = new Date();
  const sessionMinutes = minutesBetween(openSession.checkInAt, now);
  const totalWorkedMinutes = record.totalWorkedMinutes + sessionMinutes;

  await db.transaction(async (tx) => {
    await tx
      .update(attendanceSessions)
      .set({
        checkOutAt: now,
        checkOutSource: "WEB",
        updatedAt: now,
      })
      .where(eq(attendanceSessions.id, openSession.id));

    await tx
      .update(attendanceRecords)
      .set({
        status: "PRESENT",
        lastCheckOutAt: now,
        totalWorkedMinutes,
        updatedAt: now,
      })
      .where(eq(attendanceRecords.id, record.id));
  });

  await writeAuditLog({
    actorId: userId,
    action: "attendance.checked_out",
    entityType: "attendance_record",
    entityId: record.id,
    afterData: {
      workDate: record.workDate,
      checkOutAt: now.toISOString(),
      totalWorkedMinutes,
    },
  });

  return { workDate: record.workDate, totalWorkedMinutes };
}
