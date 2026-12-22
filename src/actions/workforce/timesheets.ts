"use server";

import { and, eq, gte, lte } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { timeEntries, timesheets } from "@/db/schema";
import {
  getEmployeeByUserId,
  getEmployeeRecord,
  listManagerLinks,
} from "@/db/queries/employees";
import { getTimesheet, getTimesheetById, listTimeEntriesForPeriod } from "@/db/queries/workforce";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { zonedLocalToUtc } from "@/lib/attendance-dates";
import { writeAuditLog } from "@/lib/audit";
import { canViewEmployee } from "@/lib/employee-access";
import { isLoginAllowedStatus, type EmploymentStatus } from "@/lib/hrms-constants";
import { getOrganizationTimezone } from "@/lib/organization";
import { hasPermission, requireAuth } from "@/lib/permissions";
import { canTrackOwnTime } from "@/lib/time-tracking";
import { reviewSchema, timesheetPeriodSchema } from "@/lib/validators/workforce";
import { notificationDedupeKey, writeNotification } from "@/lib/notifications";

function revalidateTimesheets() {
  revalidatePath("/timesheets");
  revalidatePath("/time-tracking");
  revalidatePath("/");
}

export async function submitTimesheetAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireAuth();
    if (!canTrackOwnTime(user)) {
      return fail("You do not have permission to submit a timesheet.");
    }
    const employee = await getEmployeeByUserId(user.id);
    if (!employee) {
      return fail("No employee profile is linked to this account.");
    }
    if (!isLoginAllowedStatus(employee.employmentStatus as EmploymentStatus)) {
      return fail("Inactive employees cannot submit timesheets.");
    }
    const parsed = timesheetPeriodSchema.safeParse({
      periodStart: formData.get("periodStart"),
      periodEnd: formData.get("periodEnd"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid timesheet period.");
    }
    if (parsed.data.periodEnd < parsed.data.periodStart) {
      return fail("Timesheet end date cannot be before the start date.");
    }
    const timezone = await getOrganizationTimezone();
    const from = zonedLocalToUtc(parsed.data.periodStart, "00:00", timezone);
    const to = zonedLocalToUtc(parsed.data.periodEnd, "23:59", timezone);
    const entries = await listTimeEntriesForPeriod(employee.id, from, to);
    const completed = entries.filter((entry) => entry.status === "COMPLETED");
    if (completed.length === 0) {
      return fail("Add completed task time before submitting this timesheet.");
    }
    if (entries.some((entry) => entry.status === "RUNNING")) {
      return fail("Stop the running timer before submitting this timesheet.");
    }

    const existing = await getTimesheet(
      employee.id,
      parsed.data.periodStart,
      parsed.data.periodEnd,
    );
    if (existing && (existing.status === "SUBMITTED" || existing.status === "APPROVED")) {
      return fail("This timesheet is already submitted.");
    }

    const now = new Date();
    const timesheetId = await db.transaction(async (tx) => {
      const [sheet] = existing
        ? await tx
            .update(timesheets)
            .set({
              status: "SUBMITTED",
              submittedAt: now,
              reviewerId: null,
              reviewedAt: null,
              reviewComment: null,
              updatedAt: now,
            })
            .where(eq(timesheets.id, existing.id))
            .returning({ id: timesheets.id })
        : await tx
            .insert(timesheets)
            .values({
              employeeId: employee.id,
              periodStart: parsed.data.periodStart,
              periodEnd: parsed.data.periodEnd,
              status: "SUBMITTED",
              submittedAt: now,
            })
            .returning({ id: timesheets.id });

      await tx
        .update(timeEntries)
        .set({ timesheetId: sheet.id, updatedAt: now })
        .where(
          and(
            eq(timeEntries.employeeId, employee.id),
            gte(timeEntries.startedAt, from),
            lte(timeEntries.startedAt, to),
            eq(timeEntries.status, "COMPLETED"),
          ),
        );
      return sheet.id;
    });

    if (employee.managerId) {
      const manager = await getEmployeeRecord(employee.managerId);
      if (manager) {
        await writeNotification({
          userId: manager.userId,
          type: "timesheet.submitted",
          title: "Timesheet submitted",
          message: `${employee.firstName} ${employee.lastName} submitted a timesheet.`,
          entityType: "timesheet",
          entityId: timesheetId,
          dedupeKey: notificationDedupeKey("timesheet.submitted", timesheetId),
        });
      }
    }
    await writeAuditLog({
      actorId: user.id,
      action: "timesheet.submitted",
      entityType: "timesheet",
      entityId: timesheetId,
      afterData: parsed.data,
    });
    revalidateTimesheets();
    return ok({ id: timesheetId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to submit the timesheet.");
  }
}

export async function reviewTimesheetAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireAuth();
    const parsed = reviewSchema.safeParse({
      requestId: formData.get("requestId"),
      decision: formData.get("decision"),
      reviewComment: formData.get("reviewComment") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid review.");
    }
    const sheet = await getTimesheetById(parsed.data.requestId);
    if (!sheet || sheet.status !== "SUBMITTED") {
      return fail("Only submitted timesheets can be reviewed.");
    }
    const employee = await getEmployeeRecord(sheet.employeeId);
    if (!employee) {
      return fail("Employee record not found.");
    }
    const viewer = await getEmployeeByUserId(user.id);
    const links = await listManagerLinks();
    const canReview =
      hasPermission(user, "employees.manage") ||
      (hasPermission(user, "timesheets.approve") &&
        canViewEmployee(user, employee.id, viewer?.id ?? null, links));
    if (!canReview) {
      return fail("You are not allowed to review this timesheet.");
    }

    const now = new Date();
    await db.transaction(async (tx) => {
      await tx
        .update(timesheets)
        .set({
          status: parsed.data.decision,
          reviewerId: user.id,
          reviewedAt: now,
          reviewComment: parsed.data.reviewComment,
          updatedAt: now,
        })
        .where(and(eq(timesheets.id, sheet.id), eq(timesheets.status, "SUBMITTED")));
      if (parsed.data.decision === "REJECTED") {
        await tx
          .update(timeEntries)
          .set({ timesheetId: null, updatedAt: now })
          .where(eq(timeEntries.timesheetId, sheet.id));
      }
    });

    await writeNotification({
      userId: employee.userId,
      type: `timesheet.${parsed.data.decision.toLowerCase()}`,
      title: `Timesheet ${parsed.data.decision.toLowerCase()}`,
      message: `Your timesheet for ${sheet.periodStart} was ${parsed.data.decision.toLowerCase()}.`,
      entityType: "timesheet",
      entityId: sheet.id,
      dedupeKey: notificationDedupeKey(
        `timesheet.${parsed.data.decision.toLowerCase()}`,
        sheet.id,
      ),
    });
    await writeAuditLog({
      actorId: user.id,
      action:
        parsed.data.decision === "APPROVED"
          ? "timesheet.approved"
          : "timesheet.rejected",
      entityType: "timesheet",
      entityId: sheet.id,
    });
    revalidateTimesheets();
    return ok({ id: sheet.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to review the timesheet.");
  }
}
