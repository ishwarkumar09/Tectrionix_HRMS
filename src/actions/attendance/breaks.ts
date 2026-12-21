"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { attendanceBreaks } from "@/db/schema";
import {
  getAttendancePolicyForEmployee,
  getOpenAttendanceBreak,
  getOpenAttendanceSession,
  listAttendanceBreaksForSessions,
} from "@/db/queries/attendance";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import {
  isUnpaidBreakType,
  normalizeBreakPolicy,
} from "@/lib/attendance-break-policy";
import {
  canEndBreak,
  canStartBreak,
  sessionMinutes,
} from "@/lib/attendance-calculations";
import { writeAuditLog } from "@/lib/audit";
import { isLoginAllowedStatus, type EmploymentStatus } from "@/lib/hrms-constants";
import { requirePermission } from "@/lib/permissions";
import { startBreakSchema } from "@/lib/validators/attendance";

function revalidateAttendance(employeeId: string) {
  revalidatePath("/");
  revalidatePath("/attendance/my-attendance");
  revalidatePath("/attendance/team");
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

export async function startBreakAction(
  formData: FormData,
): Promise<ActionResult<{ breakId: string }>> {
  try {
    const { user, employee } = await requireAttendanceEmployee();
    const parsed = startBreakSchema.safeParse({
      breakType: formData.get("breakType") ?? "SHORT",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Choose a break type.");
    }

    const openSession = await getOpenAttendanceSession(employee.id);
    const openBreak = openSession
      ? await getOpenAttendanceBreak(openSession.id)
      : null;

    if (!openSession) {
      return fail("Start a break only after checking in.");
    }
    if (!canStartBreak(true, Boolean(openBreak))) {
      return fail("End the open break before starting another.");
    }

    const policy = await getAttendancePolicyForEmployee(
      employee.id,
      new Date().toISOString().slice(0, 10),
    );
    const breakPolicy = normalizeBreakPolicy(policy?.breakPolicy);
    if (breakPolicy.maxBreakMinutes) {
      const existing = await listAttendanceBreaksForSessions([openSession.id]);
      const used = existing.reduce(
        (total, item) => total + sessionMinutes(item.startAt, item.endAt),
        0,
      );
      if (used >= breakPolicy.maxBreakMinutes) {
        return fail("The assigned policy break limit has already been reached.");
      }
    }

    const now = new Date();
    const [created] = await db
      .insert(attendanceBreaks)
      .values({
        attendanceSessionId: openSession.id,
        breakType: parsed.data.breakType,
        startAt: now,
      })
      .returning({ id: attendanceBreaks.id });

    await writeAuditLog({
      actorId: user.id,
      action: "attendance.break_started",
      entityType: "attendance_break",
      entityId: created.id,
      afterData: {
        breakType: parsed.data.breakType,
        startAt: now.toISOString(),
        unpaid: isUnpaidBreakType(parsed.data.breakType, breakPolicy),
      },
    });

    revalidateAttendance(employee.id);
    return ok({ breakId: created.id });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to start the break.";
    return fail(
      message.includes("attendance_breaks_one_open_per_session_uidx")
        ? "End the open break before starting another."
        : message,
    );
  }
}

export async function endBreakAction(): Promise<ActionResult<{ breakId: string }>> {
  try {
    const { user, employee } = await requireAttendanceEmployee();
    const openSession = await getOpenAttendanceSession(employee.id);
    if (!openSession) {
      return fail("There is no open attendance session.");
    }

    const openBreak = await getOpenAttendanceBreak(openSession.id);
    if (!openBreak || !canEndBreak(Boolean(openBreak))) {
      return fail("There is no open break to end.");
    }

    const now = new Date();
    const updated = await db
      .update(attendanceBreaks)
      .set({ endAt: now, updatedAt: now })
      .where(
        and(eq(attendanceBreaks.id, openBreak.id), isNull(attendanceBreaks.endAt)),
      )
      .returning({ id: attendanceBreaks.id });

    if (updated.length === 0) {
      return fail("This break is already ended.");
    }

    await writeAuditLog({
      actorId: user.id,
      action: "attendance.break_ended",
      entityType: "attendance_break",
      entityId: openBreak.id,
      beforeData: { startAt: openBreak.startAt.toISOString(), endAt: null },
      afterData: {
        endAt: now.toISOString(),
        durationMinutes: sessionMinutes(openBreak.startAt, now),
      },
    });

    revalidateAttendance(employee.id);
    return ok({ breakId: openBreak.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to end the break.");
  }
}
