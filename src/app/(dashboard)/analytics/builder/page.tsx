import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { RunReportButtons, SavedReportForm } from "@/components/automation/automation-forms";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listReportRuns, listSavedReports } from "@/db/queries/automation";
import { automationStatusLabel } from "@/lib/automation-constants";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function BuilderContent() {
  const access = await requirePageAccess(["reports.manage", "analytics.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="The report builder is limited to authorized roles." />
      </section>
    );
  }
  const manage = hasPermission(access.user, "reports.manage");
  const [reports, runs] = await Promise.all([
    listSavedReports(access.user.id, manage),
    listReportRuns(),
  ]);
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Analytics"
        title="Report builder"
        description="Save field selections, filters, and sorts. Exports enforce the requester's employee visibility."
      />
      {manage ? <SavedReportForm /> : null}
      {reports.length === 0 ? (
        <EmptyState title="No saved reports" description="Create a report definition to export CSV, Excel, or PDF." />
      ) : (
        <div className="space-y-3">
          {reports.map((report) => (
            <article key={report.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
              <div>
                <h2 className="font-semibold">{report.name}</h2>
                <p className="text-sm text-muted-foreground">
                  {automationStatusLabel(report.source)}
                  {report.shared ? " · Shared" : ""}
                </p>
              </div>
              <RunReportButtons reportId={report.id} />
            </article>
          ))}
        </div>
      )}
      <div>
        <h2 className="mb-3 text-lg font-semibold">Recent runs</h2>
        {runs.length === 0 ? (
          <p className="text-sm text-muted-foreground">No report runs yet.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {runs.map((run) => (
              <li key={run.id} className="rounded-xl border border-border bg-card p-3">
                {run.format} · {run.status} · {run.rowCount} rows
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export default function ReportBuilderPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BuilderContent />
    </Suspense>
  );
}
