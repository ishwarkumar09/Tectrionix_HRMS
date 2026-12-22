import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { reportRuns, scheduledReports } from "@/db/schema";
import { dueScheduledReports, getSavedReport, loadReportRows } from "@/db/queries/automation";
import { nextScheduleAt, REPORT_SOURCE_FIELDS } from "@/lib/automation-constants";
import { applyReportFilters, exportReportFile } from "@/lib/report-export";

const STORAGE_ROOT = path.join(process.cwd(), "storage", "private", "report-runs");

export async function runSavedReport(input: {
  savedReportId: string;
  format: string;
  scheduledReportId?: string | null;
  employeeIds: string[] | null;
  viewer?: { userId: string; isAdmin: boolean } | null;
}) {
  const report = await getSavedReport(input.savedReportId);
  if (!report) {
    throw new Error("Saved report not found.");
  }
  const fields = Array.isArray(report.fields) ? (report.fields as string[]) : [];
  const allowed = REPORT_SOURCE_FIELDS[report.source as keyof typeof REPORT_SOURCE_FIELDS] ?? fields;
  const selected = fields.filter((field) => allowed.includes(field));
  const filters = (report.filters ?? {}) as { field?: string; value?: string };
  const rows = applyReportFilters(
    await loadReportRows(report.source, input.employeeIds, input.viewer ?? {
      userId: report.ownerUserId,
      isAdmin: false,
    }),
    filters,
    report.sortBy,
    report.sortDir,
  );
  const table = rows.map((row) => selected.map((field) => row[field] ?? ""));
  const file = exportReportFile(input.format, report.name, selected, table);
  await mkdir(STORAGE_ROOT, { recursive: true });
  const storageKey = `${report.id}-${Date.now()}.${file.extension}`;
  await writeFile(path.join(STORAGE_ROOT, storageKey), file.body);
  const [run] = await db
    .insert(reportRuns)
    .values({
      scheduledReportId: input.scheduledReportId ?? null,
      savedReportId: report.id,
      status: "SUCCEEDED",
      format: input.format,
      rowCount: rows.length,
      storageKey,
    })
    .returning({ id: reportRuns.id });
  return { runId: run.id, rowCount: rows.length, file, storageKey, report };
}

export async function runDueScheduledReports() {
  const due = await dueScheduledReports();
  for (const item of due) {
    try {
      await runSavedReport({
        savedReportId: item.savedReportId,
        format: item.format,
        scheduledReportId: item.id,
        employeeIds: null,
      });
      await db
        .update(scheduledReports)
        .set({ lastRunAt: new Date(), nextRunAt: nextScheduleAt(item.cadence) })
        .where(eq(scheduledReports.id, item.id));
    } catch (error) {
      await db.insert(reportRuns).values({
        scheduledReportId: item.id,
        savedReportId: item.savedReportId,
        status: "FAILED",
        format: item.format,
        error: error instanceof Error ? error.message : "Scheduled report failed",
      });
    }
  }
  return due.length;
}
