"use server";

import { createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  departments,
  importJobs,
  integrationConnections,
  integrationSyncLogs,
  notificationPreferences,
  savedReports,
  scheduledReports,
  searchHistory,
  webhookEndpoints,
} from "@/db/schema";
import { getSavedReport, listRecentSearches } from "@/db/queries/automation";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { nextScheduleAt } from "@/lib/automation-constants";
import { writeAuditLog } from "@/lib/audit";
import { hasPermission } from "@/lib/permission-check";
import { requireAuth, requirePermission } from "@/lib/permissions";
import {
  approvalDecisionSchema,
  assistantAskSchema,
  importPreviewSchema,
  notificationPreferenceSchema,
  savedReportWriteSchema,
  scheduledReportWriteSchema,
  webhookWriteSchema,
} from "@/lib/validators/automation";
import { decideApproval } from "@/services/automation/engine";
import { answerAssistantQuestion } from "@/services/automation/assistant";
import { runSavedReport } from "@/services/automation/reports";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { visibleEmployeeIds } from "@/lib/employee-access";

export async function decideApprovalAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requirePermission("approvals.act");
    const parsed = approvalDecisionSchema.safeParse({
      requestId: formData.get("requestId"),
      decision: formData.get("decision"),
      comment: formData.get("comment") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid approval.");
    }
    await decideApproval({
      requestId: parsed.data.requestId,
      actorUserId: actor.id,
      decision: parsed.data.decision,
      comment: parsed.data.comment,
      manage: hasPermission(actor, "workflows.manage"),
    });
    revalidatePath("/automation/approvals");
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to decide approval.");
  }
}

export async function saveNotificationPreferenceAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAuth();
    const parsed = notificationPreferenceSchema.safeParse({
      category: formData.get("category"),
      inApp: formData.get("inApp") === "on",
      email: formData.get("email") === "on",
      push: formData.get("push") === "on",
    });
    if (!parsed.success) {
      return fail("Invalid notification preference.");
    }
    await db
      .insert(notificationPreferences)
      .values({
        userId: actor.id,
        category: parsed.data.category,
        inApp: parsed.data.inApp,
        email: parsed.data.email,
        push: parsed.data.push,
      })
      .onConflictDoUpdate({
        target: [notificationPreferences.userId, notificationPreferences.category],
        set: {
          inApp: parsed.data.inApp,
          email: parsed.data.email,
          push: parsed.data.push,
          updatedAt: new Date(),
        },
      });
    revalidatePath("/notifications");
    revalidatePath("/notifications/preferences");
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to save preference.");
  }
}

export async function createSavedReportAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("reports.manage");
    const parsed = savedReportWriteSchema.safeParse({
      name: formData.get("name"),
      source: formData.get("source"),
      fields: formData.get("fields"),
      filterField: formData.get("filterField") ?? "",
      filterValue: formData.get("filterValue") ?? "",
      groupBy: formData.get("groupBy") ?? "",
      sortBy: formData.get("sortBy") ?? "",
      sortDir: formData.get("sortDir") ?? "asc",
      shared: formData.get("shared") === "on",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid report.");
    }
    const fields = parsed.data.fields.split(",").map((item) => item.trim()).filter(Boolean);
    const [created] = await db
      .insert(savedReports)
      .values({
        name: parsed.data.name,
        source: parsed.data.source,
        fields,
        filters: { field: parsed.data.filterField, value: parsed.data.filterValue },
        groupBy: parsed.data.groupBy,
        sortBy: parsed.data.sortBy,
        sortDir: parsed.data.sortDir,
        ownerUserId: actor.id,
        shared: parsed.data.shared,
      })
      .returning({ id: savedReports.id });
    revalidatePath("/analytics/builder");
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to save report.");
  }
}

export async function scheduleReportAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requirePermission("reports.schedule");
    const parsed = scheduledReportWriteSchema.safeParse({
      savedReportId: formData.get("savedReportId"),
      cadence: formData.get("cadence"),
      format: formData.get("format"),
    });
    if (!parsed.success) {
      return fail("Invalid schedule.");
    }
    const report = await getSavedReport(parsed.data.savedReportId);
    if (!report) {
      return fail("Saved report not found.");
    }
    await db.insert(scheduledReports).values({
      savedReportId: report.id,
      cadence: parsed.data.cadence,
      format: parsed.data.format,
      nextRunAt: nextScheduleAt(parsed.data.cadence),
      createdByUserId: actor.id,
    });
    revalidatePath("/analytics/scheduled");
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to schedule report.");
  }
}

export async function runSavedReportNowAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAuth();
    if (!hasPermission(actor, "reports.manage") && !hasPermission(actor, "analytics.read")) {
      return fail("You cannot run this report.");
    }
    const savedReportId = String(formData.get("savedReportId") ?? "");
    const format = String(formData.get("format") ?? "CSV");
    const report = await getSavedReport(savedReportId);
    if (!report) {
      return fail("Saved report not found.");
    }
    if (report.ownerUserId !== actor.id && !report.shared && !hasPermission(actor, "reports.manage")) {
      return fail("You cannot run this report.");
    }
    const viewer = await getEmployeeByUserId(actor.id);
    const links = await listManagerLinks();
    const visible = visibleEmployeeIds(actor, viewer?.id ?? null, links);
    await runSavedReport({
      savedReportId,
      format,
      employeeIds: visible ? [...visible] : null,
      viewer: {
        userId: actor.id,
        isAdmin: actor.roles.includes("SUPER_ADMIN") || actor.roles.includes("ADMIN"),
      },
    });
    revalidatePath("/analytics/builder");
    revalidatePath("/analytics/scheduled");
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to run report.");
  }
}

export async function askAssistantAction(formData: FormData): Promise<ActionResult<{ threadId: string }>> {
  try {
    const actor = await requirePermission("assistant.use");
    const parsed = assistantAskSchema.safeParse({
      threadId: formData.get("threadId") || undefined,
      question: formData.get("question"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid question.");
    }
    const result = await answerAssistantQuestion({
      user: actor,
      threadId: parsed.data.threadId,
      question: parsed.data.question,
    });
    revalidatePath("/assistant");
    return ok({ threadId: result.threadId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to ask the assistant.");
  }
}

export async function syncIntegrationAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requirePermission("integrations.manage");
    const connectionId = String(formData.get("connectionId") ?? "");
    const [connection] = await db
      .select()
      .from(integrationConnections)
      .where(eq(integrationConnections.id, connectionId))
      .limit(1);
    if (!connection) {
      return fail("Integration not found.");
    }
    const configured =
      connection.provider === "email"
        ? Boolean(process.env.SMTP_URL)
        : connection.provider === "webhook"
          ? true
          : false;
    const status = configured && connection.provider === "webhook" ? "CONFIGURED" : "NOT_CONFIGURED";
    await db.insert(integrationSyncLogs).values({
      connectionId,
      status: configured ? "SKIPPED" : "NOT_CONFIGURED",
      message: configured
        ? "Adapter is defined. No live provider credentials are connected for a data sync."
        : `${connection.name} is not configured. Add provider credentials before syncing.`,
    });
    await db
      .update(integrationConnections)
      .set({
        status,
        lastSyncAt: new Date(),
        lastError: configured ? null : "Provider credentials are not configured.",
        updatedAt: new Date(),
      })
      .where(eq(integrationConnections.id, connectionId));
    await writeAuditLog({
      actorId: actor.id,
      action: "integration.sync_attempt",
      entityType: "integration_connection",
      entityId: connectionId,
    });
    revalidatePath("/integrations");
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to sync integration.");
  }
}

export async function createWebhookAction(
  formData: FormData,
): Promise<ActionResult<{ secret: string }>> {
  try {
    const actor = await requirePermission("integrations.manage");
    const parsed = webhookWriteSchema.safeParse({
      name: formData.get("name"),
      url: formData.get("url"),
      events: formData.get("events"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid webhook.");
    }
    const secret = randomBytes(24).toString("hex");
    const secretHash = createHash("sha256").update(secret).digest("hex");
    await db.insert(webhookEndpoints).values({
      name: parsed.data.name,
      url: parsed.data.url,
      secretHash,
      events: parsed.data.events.split(",").map((item) => item.trim()).filter(Boolean),
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "webhook.created",
      entityType: "webhook_endpoint",
    });
    revalidatePath("/integrations");
    return ok({ secret });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create webhook.");
  }
}

function parseCsv(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split(",").map((cell) => cell.trim().replace(/^"|"$/g, "")));
}

export async function previewImportAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("imports.manage");
    const parsed = importPreviewSchema.safeParse({ kind: formData.get("kind") ?? "departments" });
    if (!parsed.success) {
      return fail("Invalid import type.");
    }
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return fail("Choose a CSV file.");
    }
    const rows = parseCsv(await file.text());
    if (rows.length < 2) {
      return fail("The CSV needs a header row and at least one data row.");
    }
    const header = rows[0].map((cell) => cell.toLowerCase());
    const nameIndex = header.indexOf("name");
    if (nameIndex < 0) {
      return fail("The CSV must include a name column.");
    }
    const existing = await db.select({ name: departments.name }).from(departments);
    const existingNames = new Set(existing.map((row) => row.name.toLowerCase()));
    const preview = rows.slice(1).map((row, index) => {
      const name = row[nameIndex] ?? "";
      const duplicate = existingNames.has(name.toLowerCase());
      return {
        line: index + 2,
        name,
        description: row[header.indexOf("description")] ?? "",
        valid: name.length >= 2 && !duplicate,
        error: name.length < 2 ? "Name is required." : duplicate ? "Department already exists." : null,
      };
    });
    const [created] = await db
      .insert(importJobs)
      .values({
        kind: parsed.data.kind,
        fileName: file.name,
        mapping: { name: "name", description: "description" },
        preview,
        errorReport: preview.filter((row) => !row.valid),
        createdByUserId: actor.id,
      })
      .returning({ id: importJobs.id });
    revalidatePath("/automation/imports");
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to preview import.");
  }
}

export async function commitImportAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requirePermission("imports.manage");
    const jobId = String(formData.get("jobId") ?? "");
    const [job] = await db.select().from(importJobs).where(eq(importJobs.id, jobId)).limit(1);
    if (!job || job.status !== "PREVIEW") {
      return fail("Import preview not found.");
    }
    const preview = Array.isArray(job.preview) ? (job.preview as Array<{ name: string; description: string; valid: boolean }>) : [];
    let createdCount = 0;
    let skippedCount = 0;
    for (const row of preview) {
      if (!row.valid) {
        skippedCount += 1;
        continue;
      }
      await db
        .insert(departments)
        .values({ name: row.name, description: row.description || null, isActive: true })
        .onConflictDoNothing({ target: departments.name });
      createdCount += 1;
    }
    await db
      .update(importJobs)
      .set({
        status: "COMPLETED",
        createdCount,
        skippedCount,
        finishedAt: new Date(),
      })
      .where(eq(importJobs.id, jobId));
    await writeAuditLog({
      actorId: actor.id,
      action: "import.completed",
      entityType: "import_job",
      entityId: jobId,
      afterData: { createdCount, skippedCount },
    });
    revalidatePath("/automation/imports");
    revalidatePath("/people/departments");
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to commit import.");
  }
}

export async function recordSearchAction(query: string) {
  const actor = await requireAuth();
  const value = query.trim();
  if (value.length < 2) {
    return;
  }
  await db.insert(searchHistory).values({ userId: actor.id, query: value });
}

export async function listRecentSearchesAction() {
  const actor = await requireAuth();
  const rows = await listRecentSearches(actor.id);
  return [...new Set(rows.map((row) => row.query))].slice(0, 6);
}
