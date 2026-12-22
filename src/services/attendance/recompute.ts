import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  attendanceBreaks,
  attendanceRecords,
  attendanceSessions,
} from "@/db/schema";
import { getAttendancePolicyForEmployee } from "@/db/queries/attendance";
import {
  isUnpaidBreakType,
  normalizeBreakPolicy,
} from "@/lib/attendance-break-policy";
import {
  earlyLeaveByMinutes,
  lateByMinutes,
  netWorkedMinutes,
  overtimeMinutes,
  resolveAttendanceStatus,
  sessionMinutes,
} from "@/lib/attendance-calculations";
import {
  applyShiftToPolicy,
  resolveEmployeeShift,
} from "@/services/shifts/resolve";

type Queryable = Pick<typeof db, "select" | "update">;

export async function recomputeAttendanceRecord(
  recordId: string,
  now = new Date(),
  executor: Queryable = db,
) {
  const [record] = await executor
    .select()
    .from(attendanceRecords)
    .where(eq(attendanceRecords.id, recordId))
    .limit(1);

  if (!record) {
    throw new Error("Attendance record not found.");
  }

  const assignedPolicy = await getAttendancePolicyForEmployee(
    record.employeeId,
    record.workDate,
  );
  if (!assignedPolicy) {
    throw new Error("No attendance policy is assigned.");
  }
  const shift = await resolveEmployeeShift(record.employeeId, record.workDate);
  const policy = applyShiftToPolicy(assignedPolicy, shift);

  const sessions = await executor
    .select()
    .from(attendanceSessions)
    .where(eq(attendanceSessions.attendanceRecordId, record.id))
    .orderBy(attendanceSessions.checkInAt);
  const breaks =
    sessions.length === 0
      ? []
      : await executor
          .select()
          .from(attendanceBreaks)
          .where(
            inArray(
              attendanceBreaks.attendanceSessionId,
              sessions.map((session) => session.id),
            ),
          );

  const breakPolicy = normalizeBreakPolicy(policy.breakPolicy);
  const breakIntervals = breaks.map((item) => ({
    startAt: item.startAt,
    endAt: item.endAt,
    unpaid: isUnpaidBreakType(item.breakType, breakPolicy),
  }));
  const sessionIntervals = sessions.map((session) => ({
    checkInAt: session.checkInAt,
    checkOutAt: session.checkOutAt,
  }));
  const totalBreakMinutes = breaks.reduce(
    (total, item) => total + sessionMinutes(item.startAt, item.endAt, now),
    0,
  );
  const totalWorkedMinutes = netWorkedMinutes(
    sessionIntervals,
    breakIntervals,
    now,
  );
  const firstCheckInAt = sessions[0]?.checkInAt ?? record.firstCheckInAt;
  const lastClosed = [...sessions]
    .reverse()
    .find((session) => session.checkOutAt);
  const openSession = sessions.some((session) => !session.checkOutAt);
  const lastCheckOutAt = openSession
    ? null
    : (lastClosed?.checkOutAt ?? record.lastCheckOutAt);
  const lateMinutes = firstCheckInAt
    ? lateByMinutes(firstCheckInAt, policy)
    : 0;
  const earlyMinutes = lastCheckOutAt
    ? earlyLeaveByMinutes(lastCheckOutAt, policy)
    : 0;
  const status = resolveAttendanceStatus({
    lateByMinutes: lateMinutes,
    totalWorkedMinutes,
    requiredWorkMinutes: policy.requiredWorkMinutes,
    halfDayThresholdMinutes: policy.halfDayThresholdMinutes,
    checkedOut: Boolean(lastCheckOutAt) && !openSession,
  });
  const overtime = overtimeMinutes({
    totalWorkedMinutes,
    requiredWorkMinutes: policy.requiredWorkMinutes,
    overtimeEnabled: assignedPolicy.overtimeEnabled,
    overtimeAfterMinutes: assignedPolicy.overtimeAfterMinutes,
    minOvertimeMinutes: assignedPolicy.minOvertimeMinutes,
    overtimeEligible: shift?.overtimeEligible ?? true,
  });

  await executor
    .update(attendanceRecords)
    .set({
      firstCheckInAt,
      lastCheckOutAt,
      totalWorkedMinutes,
      totalBreakMinutes,
      lateByMinutes: lateMinutes,
      earlyLeaveByMinutes: earlyMinutes,
      overtimeMinutes: overtime,
      shiftId: shift?.id ?? record.shiftId,
      status,
      updatedAt: now,
    })
    .where(eq(attendanceRecords.id, record.id));

  return {
    recordId: record.id,
    totalWorkedMinutes,
    totalBreakMinutes,
    status,
    lateByMinutes: lateMinutes,
    earlyLeaveByMinutes: earlyMinutes,
  };
}
