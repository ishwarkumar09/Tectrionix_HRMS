import { and, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { companyDocuments, employeePersonalProfiles, employees } from "@/db/schema";
import { pendingDelayedRuns } from "@/db/queries/automation";
import { dispatchWorkflowTrigger, executeWorkflowRun } from "@/services/automation/engine";
import { runDueScheduledReports } from "@/services/automation/reports";
import { runRetentionJobs } from "@/services/readiness/retention";
import { runNotificationReminders } from "@/services/notifications/reminders";

function monthDay(value: string) {
  return value.slice(5);
}

export async function runAutomationJobs() {
  await runNotificationReminders();
  const delayed = await pendingDelayedRuns();
  for (const run of delayed) {
    await executeWorkflowRun(run.id);
  }

  const today = new Date().toISOString().slice(0, 10);
  const md = monthDay(today);
  const profiles = await db
    .select({
      employeeId: employeePersonalProfiles.employeeId,
      dateOfBirth: employeePersonalProfiles.dateOfBirth,
      userId: employees.userId,
      joiningDate: employees.joiningDate,
    })
    .from(employeePersonalProfiles)
    .innerJoin(employees, eq(employeePersonalProfiles.employeeId, employees.id));
  for (const profile of profiles) {
    if (profile.dateOfBirth && monthDay(profile.dateOfBirth) === md) {
      await dispatchWorkflowTrigger({
        trigger: "birthday.approaching",
        entityType: "employee",
        entityId: profile.employeeId,
        payload: { employeeId: profile.employeeId, userId: profile.userId, date: today },
      });
    }
    if (monthDay(profile.joiningDate) === md) {
      await dispatchWorkflowTrigger({
        trigger: "anniversary.approaching",
        entityType: "employee",
        entityId: profile.employeeId,
        payload: { employeeId: profile.employeeId, userId: profile.userId, date: today },
      });
    }
  }

  const expiring = await db
    .select({ id: companyDocuments.id, title: companyDocuments.title })
    .from(companyDocuments)
    .where(and(eq(companyDocuments.isArchived, false), gte(companyDocuments.expiresOn, today), lte(companyDocuments.expiresOn, today)));
  for (const document of expiring) {
    await dispatchWorkflowTrigger({
      trigger: "document.expiring",
      entityType: "company_document",
      entityId: document.id,
      payload: { title: document.title, date: today },
    });
  }

  const scheduled = await runDueScheduledReports();
  const retention = await runRetentionJobs();
  return { delayed: delayed.length, scheduled, retention };
}
