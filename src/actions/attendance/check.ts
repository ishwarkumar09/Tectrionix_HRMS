"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  attendanceBreaks,
  attendanceRecords,
  attendanceSessions,
} from "@/db/schema";
import {
  getAttendancePolicyForEmployee,
  getAttendanceRecordForDate,
  getOpenAttendanceBreak,
  getOpenAttendanceSession,
} from "@/db/queries/attendance";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { normalizeBreakPolicy } from "@/lib/attendance-break-policy";
import {
  canCheckIn,
  canCheckOut,
  lateByMinutes,
  resolveAttendanceStatus,
} from "@/lib/attendance-calculations";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { writeAuditLog } from "@/lib/audit";
import { isLoginAllowedStatus, type EmploymentStatus } from "@/lib/hrms-constants";
import { requirePermission } from "@/lib/permissions";
import { recomputeAttendanceRecord } from "@/services/attendance/recompute";

function revalidateAttendance(employeeId: string) {
  revalidatePath("/");
  revalidatePath("/attendance/my-attendance");
  revalidatePath("/attendance/team");
  revalidatePath("/attendance/reports");
  revalidatePath("/attendance/corrections");
  revalidatePath(`/people/employees/${employeeId}`);
}

async function requireAttendanceEmployee() {
  const user = await requirePermission("attendance.read_self");
  const employee = await getEmployeeByUserId(user.id);
  if (!employee) {
    throw new Error("No employee profile is linked to this account.");
  }
  if (!isLoginAllowedStatus(employee.employmentStatus as EmploymentStatus)) {
    throw new Error("Inactive employees cannot record attendance.");
  }
  return { user, employee };
}

export async function checkInAction(): Promise<ActionResult<{ recordId: string }>> {
  try {
    const { user, employee } = await requireAttendanceEmployee();
    const now = new Date();
    const provisionalDate = now.toISOString().slice(0, 10);
    const policy = await getAttendancePolicyForEmployee(
      employee.id,
      provisionalDate,
    );
    if (!policy) {
      return fail("No attendance policy is assigned.");
    }

    const workDate = getLocalWorkDate(now, policy.timezone);
    const assignedPolicy =
      (await getAttendancePolicyForEmployee(employee.id, workDate)) ?? policy;

    if (
      employee.workLocation === "REMOTE" &&
      !assignedPolicy.allowRemoteAttendance
    ) {
      return fail("Remote attendance is not allowed by the assigned policy.");
    }

    const openSession = await getOpenAttendanceSession(employee.id);
    if (!canCheckIn(Boolean(openSession))) {
      return fail("You already have an open attendance session.");
    }

    const lateMinutes = lateByMinutes(now, assignedPolicy);
    const status = resolveAttendanceStatus({
      lateByMinutes: lateMinutes,
      totalWorkedMinutes: 0,
      requiredWorkMinutes: assignedPolicy.requiredWorkMinutes,
      halfDayThresholdMinutes: assignedPolicy.halfDayThresholdMinutes,
      checkedOut: false,
    });

    const recordId = await db.transaction(async (tx) => {
      const existing = await getAttendanceRecordForDate(employee.id, workDate);
      let record = existing;

      if (!record) {
        const [created] = await tx
          .insert(attendanceRecords)
          .values({
            employeeId: employee.id,
            workDate,
            policyId: assignedPolicy.id,
            status,
            firstCheckInAt: now,
            lateByMinutes: lateMinutes,
            source: "WEB",
          })
          .returning();
        record = created;
      } else if (!record.firstCheckInAt) {
        await tx
          .update(attendanceRecords)
          .set({
            firstCheckInAt: now,
            lateByMinutes: lateMinutes,
            status,
            updatedAt: now,
          })
          .where(eq(attendanceRecords.id, record.id));
      }

      await tx.insert(attendanceSessions).values({
        attendanceRecordId: record.id,
        employeeId: employee.id,
        checkInAt: now,
        checkInSource: "WEB",
      });

      return record.id;
    });

    await writeAuditLog({
      actorId: user.id,
      action: "attendance.checked_in",
      entityType: "attendance_record",
      entityId: recordId,
      afterData: {
        workDate,
        checkInAt: now.toISOString(),
        lateByMinutes: lateMinutes,
      },
    });

    revalidateAttendance(employee.id);
    return ok({ recordId });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to check in.";
    return fail(
      message.includes("attendance_sessions_one_open_per_employee_uidx")
        ? "You already have an open attendance session."
        : message,
    );
  }
}

export async function checkOutAction(): Promise<
  ActionResult<{ recordId: string }>
> {
  try {
    const { user, employee } = await requireAttendanceEmployee();
    const openSession = await getOpenAttendanceSession(employee.id);
    const openBreak = openSession
      ? await getOpenAttendanceBreak(openSession.id)
      : null;

    if (!openSession) {
      return fail("Check out requires an open check-in session.");
    }

    const [record] = await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.id, openSession.attendanceRecordId))
      .limit(1);

    if (!record) {
      return fail("Attendance record not found.");
    }

    const policy = await getAttendancePolicyForEmployee(
      employee.id,
      record.workDate,
    );
    if (!policy) {
      return fail("No attendance policy is assigned.");
    }

    const breakPolicy = normalizeBreakPolicy(policy.breakPolicy);
    if (
      !canCheckOut(
        true,
        Boolean(openBreak),
        breakPolicy.requireEndBreakBeforeCheckout,
      )
    ) {
      return fail("End the open break before checking out.");
    }

    const now = new Date();
    const totals = await db.transaction(async (tx) => {
      if (openBreak && !breakPolicy.requireEndBreakBeforeCheckout) {
        await tx
          .update(attendanceBreaks)
          .set({ endAt: now, updatedAt: now })
          .where(
            and(
              eq(attendanceBreaks.id, openBreak.id),
              isNull(attendanceBreaks.endAt),
            ),
          );
      }

      const updated = await tx
        .update(attendanceSessions)
        .set({
          checkOutAt: now,
          checkOutSource: "WEB",
          updatedAt: now,
        })
        .where(
          and(
            eq(attendanceSessions.id, openSession.id),
            isNull(attendanceSessions.checkOutAt),
          ),
        )
        .returning({ id: attendanceSessions.id });

      if (updated.length === 0) {
        throw new Error("This attendance session is already checked out.");
      }

      return recomputeAttendanceRecord(record.id, now, tx);
    });

    await writeAuditLog({
      actorId: user.id,
      action: "attendance.checked_out",
      entityType: "attendance_record",
      entityId: record.id,
      beforeData: {
        lastCheckOutAt: record.lastCheckOutAt,
        totalWorkedMinutes: record.totalWorkedMinutes,
      },
      afterData: {
        checkOutAt: now.toISOString(),
        totalWorkedMinutes: totals.totalWorkedMinutes,
        status: totals.status,
      },
    });

    revalidateAttendance(employee.id);
    return ok({ recordId: record.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to check out.");
  }
}
