"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { timeEntries } from "@/db/schema";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { getIssueById, getProjectById, getProjectMembership } from "@/db/queries/projects";
import { getRunningTimeEntry, getTimeEntryById } from "@/db/queries/time-tracking";
import { findTimesheetLock } from "@/db/queries/workforce";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { zonedLocalToUtc, getLocalWorkDate } from "@/lib/attendance-dates";
import { writeAuditLog } from "@/lib/audit";
import { isLoginAllowedStatus, type EmploymentStatus } from "@/lib/hrms-constants";
import { getOrganizationTimezone } from "@/lib/organization";
import { requireAuth } from "@/lib/permissions";
import { canViewProject } from "@/lib/project-access";
import {
  canEditTimeEntry,
  canTrackOwnTime,
  canVoidTimeEntry,
  durationMinutesBetween,
} from "@/lib/time-tracking";
import {
  manualTimeEntrySchema,
  startTimerSchema,
  stopTimerSchema,
  switchTimerSchema,
  updateTimeEntrySchema,
} from "@/lib/validators/time-tracking";

function revalidateTimeTracking(projectId?: string, employeeId?: string) {
  revalidatePath("/");
  revalidatePath("/time-tracking");
  revalidatePath("/my-work");
  revalidatePath("/reports");
  if (projectId) {
    revalidatePath(`/projects/${projectId}`);
  }
  if (employeeId) {
    revalidatePath(`/people/employees/${employeeId}`);
  }
}

async function requireTimeEmployee() {
  const user = await requireAuth();
  if (!canTrackOwnTime(user)) {
    throw new Error("You do not have permission to track task time.");
  }
  const employee = await getEmployeeByUserId(user.id);
  if (!employee) {
    throw new Error("No employee profile is linked to this account.");
  }
  if (!isLoginAllowedStatus(employee.employmentStatus as EmploymentStatus)) {
    throw new Error("Inactive employees cannot track task time.");
  }
  return { user, employee };
}

async function requireTrackableIssue(userId: string, issueId: string, user: Awaited<ReturnType<typeof requireAuth>>) {
  const issue = await getIssueById(issueId);
  if (!issue) {
    throw new Error("Issue not found.");
  }
  const project = await getProjectById(issue.projectId);
  if (!project || project.archivedAt) {
    throw new Error("Project not found.");
  }
  const membership = await getProjectMembership(project.id, userId);
  if (!canViewProject(user, membership?.role ?? null)) {
    throw new Error("You do not have permission to track time on this issue.");
  }
  return { issue, project };
}

async function stopRunningEntry(
  employeeId: string,
  now: Date,
  description?: string | null,
) {
  const running = await getRunningTimeEntry(employeeId);
  if (!running) {
    return null;
  }
  const durationMinutes = durationMinutesBetween(running.startedAt, now);
  if (durationMinutes < 1) {
    throw new Error("The timer must run for at least one minute before it can be stopped.");
  }
  const [stopped] = await db
    .update(timeEntries)
    .set({
      endedAt: now,
      durationMinutes,
      description: description ?? running.description,
      status: "COMPLETED",
      updatedAt: now,
    })
    .where(and(eq(timeEntries.id, running.id), eq(timeEntries.status, "RUNNING")))
    .returning({ id: timeEntries.id, durationMinutes: timeEntries.durationMinutes });
  if (!stopped) {
    throw new Error("The running timer could not be stopped.");
  }
  return { ...running, durationMinutes, endedAt: now };
}

export async function startTimerAction(input: {
  issueId: string;
  description?: string;
}): Promise<ActionResult<{ id: string }>> {
  try {
    const { user, employee } = await requireTimeEmployee();
    const parsed = startTimerSchema.safeParse(input);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid timer start.");
    }
    const { issue, project } = await requireTrackableIssue(user.id, parsed.data.issueId, user);
    const running = await getRunningTimeEntry(employee.id);
    if (running) {
      return fail("Stop or switch the current timer before starting another.");
    }

    const now = new Date();
    if (await findTimesheetLock(employee.id, now)) {
      return fail("This week's timesheet is locked. Ask a manager to reject it before adding time.");
    }
    const [created] = await db
      .insert(timeEntries)
      .values({
        employeeId: employee.id,
        issueId: issue.id,
        startedAt: now,
        description: parsed.data.description,
        source: "TIMER",
        status: "RUNNING",
      })
      .returning({ id: timeEntries.id });

    await writeAuditLog({
      actorId: user.id,
      action: "time.timer_started",
      entityType: "time_entry",
      entityId: created.id,
      afterData: { issueId: issue.id, startedAt: now.toISOString() },
    });
    revalidateTimeTracking(project.id, employee.id);
    return ok(created);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to start the timer.";
    return fail(
      message.includes("time_entries_one_running_per_employee_uidx")
        ? "You already have a running timer."
        : message,
    );
  }
}

export async function stopTimerAction(input?: {
  description?: string;
}): Promise<ActionResult<{ id: string; durationMinutes: number }>> {
  try {
    const { user, employee } = await requireTimeEmployee();
    const parsed = stopTimerSchema.safeParse(input ?? {});
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid timer stop.");
    }
    const now = new Date();
    const stopped = await stopRunningEntry(employee.id, now, parsed.data.description);
    if (!stopped) {
      return fail("There is no running timer to stop.");
    }
    await writeAuditLog({
      actorId: user.id,
      action: "time.timer_stopped",
      entityType: "time_entry",
      entityId: stopped.id,
      afterData: {
        endedAt: now.toISOString(),
        durationMinutes: stopped.durationMinutes,
      },
    });
    const { dispatchProjectWorkflow } = await import("@/services/automation/engine");
    await dispatchProjectWorkflow({
      trigger: "work.logged",
      projectId: stopped.projectId,
      entityType: "issue",
      entityId: stopped.issueId,
      actorUserId: user.id,
      payload: { durationMinutes: String(stopped.durationMinutes) },
    });
    revalidateTimeTracking(stopped.projectId, employee.id);
    return ok({ id: stopped.id, durationMinutes: stopped.durationMinutes });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to stop the timer.");
  }
}

export async function switchTimerAction(input: {
  issueId: string;
  description?: string;
}): Promise<ActionResult<{ id: string }>> {
  try {
    const { user, employee } = await requireTimeEmployee();
    const parsed = switchTimerSchema.safeParse(input);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid timer switch.");
    }
    const { issue, project } = await requireTrackableIssue(user.id, parsed.data.issueId, user);
    const running = await getRunningTimeEntry(employee.id);
    if (running?.issueId === issue.id) {
      return fail("The timer is already running on this issue.");
    }

    const now = new Date();
    const created = await db.transaction(async (tx) => {
      if (running) {
        const durationMinutes = durationMinutesBetween(running.startedAt, now);
        if (durationMinutes < 1) {
          throw new Error("The current timer must run for at least one minute before switching.");
        }
        const [stopped] = await tx
          .update(timeEntries)
          .set({
            endedAt: now,
            durationMinutes,
            status: "COMPLETED",
            updatedAt: now,
          })
          .where(and(eq(timeEntries.id, running.id), eq(timeEntries.status, "RUNNING")))
          .returning({ id: timeEntries.id });
        if (!stopped) {
          throw new Error("The current timer could not be stopped.");
        }
      }

      const [started] = await tx
        .insert(timeEntries)
        .values({
          employeeId: employee.id,
          issueId: issue.id,
          startedAt: now,
          description: parsed.data.description,
          source: "TIMER",
          status: "RUNNING",
        })
        .returning({ id: timeEntries.id });
      return started;
    });

    await writeAuditLog({
      actorId: user.id,
      action: "time.timer_switched",
      entityType: "time_entry",
      entityId: created.id,
      beforeData: running ? { issueId: running.issueId, entryId: running.id } : null,
      afterData: { issueId: issue.id },
    });
    revalidateTimeTracking(project.id, employee.id);
    return ok(created);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to switch the timer.";
    return fail(
      message.includes("time_entries_one_running_per_employee_uidx")
        ? "You already have a running timer."
        : message,
    );
  }
}

export async function createManualTimeEntryAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const { user, employee } = await requireTimeEmployee();
    const parsed = manualTimeEntrySchema.safeParse({
      issueId: formData.get("issueId"),
      workDate: formData.get("workDate"),
      durationMinutes: formData.get("durationMinutes"),
      description: formData.get("description") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid manual time entry.");
    }
    const { issue, project } = await requireTrackableIssue(user.id, parsed.data.issueId, user);
    const timezone = await getOrganizationTimezone();
    const today = getLocalWorkDate(new Date(), timezone);
    if (parsed.data.workDate > today) {
      return fail("Manual time cannot be logged for a future date.");
    }

    const startedAt = zonedLocalToUtc(parsed.data.workDate, "09:00", timezone);
    if (await findTimesheetLock(employee.id, startedAt)) {
      return fail("This week's timesheet is locked. Ask a manager to reject it before adding time.");
    }
    const endedAt = new Date(startedAt.getTime() + parsed.data.durationMinutes * 60000);
    const [created] = await db
      .insert(timeEntries)
      .values({
        employeeId: employee.id,
        issueId: issue.id,
        startedAt,
        endedAt,
        durationMinutes: parsed.data.durationMinutes,
        description: parsed.data.description,
        source: "MANUAL",
        status: "COMPLETED",
        billable: formData.get("billable") !== "off",
      })
      .returning({ id: timeEntries.id });

    await writeAuditLog({
      actorId: user.id,
      action: "time.manual_created",
      entityType: "time_entry",
      entityId: created.id,
      afterData: parsed.data,
    });
    const { dispatchProjectWorkflow } = await import("@/services/automation/engine");
    await dispatchProjectWorkflow({
      trigger: "work.logged",
      projectId: project.id,
      entityType: "issue",
      entityId: issue.id,
      actorUserId: user.id,
      payload: { durationMinutes: String(parsed.data.durationMinutes) },
    });
    revalidateTimeTracking(project.id, employee.id);
    return ok(created);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to add the time entry.");
  }
}

export async function updateTimeEntryAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireAuth();
    const parsed = updateTimeEntrySchema.safeParse({
      entryId: formData.get("entryId"),
      durationMinutes: formData.get("durationMinutes"),
      description: formData.get("description") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid time entry update.");
    }
    const entry = await getTimeEntryById(parsed.data.entryId);
    if (!entry) {
      return fail("Time entry not found.");
    }
    if (!canEditTimeEntry(user, entry)) {
      return fail("You do not have permission to edit this time entry.");
    }

    const endedAt = new Date(entry.startedAt.getTime() + parsed.data.durationMinutes * 60000);
    await db
      .update(timeEntries)
      .set({
        durationMinutes: parsed.data.durationMinutes,
        description: parsed.data.description,
        endedAt,
        updatedAt: new Date(),
      })
      .where(eq(timeEntries.id, entry.id));

    await writeAuditLog({
      actorId: user.id,
      action: "time.entry_updated",
      entityType: "time_entry",
      entityId: entry.id,
      beforeData: {
        durationMinutes: entry.durationMinutes,
        description: entry.description,
      },
      afterData: parsed.data,
    });
    revalidateTimeTracking(entry.projectId, entry.employeeId);
    return ok({ id: entry.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update the time entry.");
  }
}

export async function voidTimeEntryAction(entryId: string): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireAuth();
    const entry = await getTimeEntryById(entryId);
    if (!entry) {
      return fail("Time entry not found.");
    }
    if (!canVoidTimeEntry(user, entry)) {
      return fail("You do not have permission to remove this time entry.");
    }
    await db
      .update(timeEntries)
      .set({
        status: "VOIDED",
        updatedAt: new Date(),
      })
      .where(eq(timeEntries.id, entry.id));
    await writeAuditLog({
      actorId: user.id,
      action: "time.entry_voided",
      entityType: "time_entry",
      entityId: entry.id,
      beforeData: { status: entry.status, durationMinutes: entry.durationMinutes },
      afterData: { status: "VOIDED" },
    });
    revalidateTimeTracking(entry.projectId, entry.employeeId);
    return ok({ id: entry.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to remove the time entry.");
  }
}
