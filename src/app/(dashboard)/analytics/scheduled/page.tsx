import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ScheduleReportForm } from "@/components/automation/automation-forms";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listSavedReports, listScheduledReports } from "@/db/queries/automation";
import { automationStatusLabel } from "@/lib/automation-constants";
import { formatDateTime } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";

async function ScheduledContent() {
  const access = await requirePageAccess(["reports.schedule"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Scheduled reports are limited to HR administrators." />
      </section>
    );
  }
  const [reports, scheduled, timezone, dateFormat] = await Promise.all([
    listSavedReports(access.user.id, true),
    listScheduledReports(),
    getOrganizationTimezone(),
    getOrganizationDateFormat(),
  ]);
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Analytics"
        title="Scheduled reports"
        description="Saved reports can run daily, weekly, or monthly through the reminders job."
      />
      <ScheduleReportForm reports={reports.map((report) => ({ id: report.id, name: report.name }))} />
      <DataTable
        tableId="scheduled-reports"
        rows={scheduled}
        getRowKey={(row) => row.id}
        emptyTitle="No schedules"
        emptyDescription="Schedule a saved report to generate files automatically."
        columns={[
          { key: "name", header: "Report", render: (row) => row.reportName },
          { key: "cadence", header: "Cadence", render: (row) => automationStatusLabel(row.cadence) },
          { key: "format", header: "Format", render: (row) => row.format },
          { key: "status", header: "Status", render: (row) => automationStatusLabel(row.status) },
          {
            key: "next",
            header: "Next run",
            render: (row) => formatDateTime(row.nextRunAt, timezone, dateFormat),
          },
        ]}
      />
    </section>
  );
}

export default function ScheduledReportsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ScheduledContent />
    </Suspense>
  );
}
