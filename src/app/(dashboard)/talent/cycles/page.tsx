import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { CycleCreateForm } from "@/components/talent/talent-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listPerformanceCycles, listReviewTemplates } from "@/db/queries/talent";
import { formatDate } from "@/lib/format";
import { getOrganizationDateFormat } from "@/lib/organization";
import { talentStatusLabel } from "@/lib/talent-constants";
import { requirePageAccess } from "@/lib/page-access";

async function CyclesContent() {
  const access = await requirePageAccess(["performance.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Performance cycles are limited to HR." />
      </section>
    );
  }
  const [cycles, templates, dateFormat] = await Promise.all([
    listPerformanceCycles(),
    listReviewTemplates(),
    getOrganizationDateFormat(),
  ]);
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Performance and Development"
        title="Performance cycles"
        description="Open a configured cycle to create reviews for active employees. Ratings are never taken from attendance or tracked hours."
        actions={
          <CycleCreateForm
            templates={templates.map((template) => ({ id: template.id, label: template.name }))}
          />
        }
      />
      <DataTable
        tableId="talent-cycles"
        rows={cycles}
        getRowKey={(row) => row.id}
        emptyTitle="No cycles"
        emptyDescription="Create a cycle from a review template."
        columns={[
          {
            key: "name",
            header: "Cycle",
            render: (row) => (
              <Link href={`/talent/cycles/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {row.name}
              </Link>
            ),
            searchValue: (row) => row.name,
          },
          { key: "kind", header: "Cadence", render: (row) => talentStatusLabel(row.kind) },
          { key: "template", header: "Template", render: (row) => row.templateName },
          {
            key: "dates",
            header: "Dates",
            render: (row) =>
              `${formatDate(row.startDate, dateFormat)} – ${formatDate(row.endDate, dateFormat)}`,
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{talentStatusLabel(row.status)}</Badge>,
          },
        ]}
      />
    </section>
  );
}

export default function CyclesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CyclesContent />
    </Suspense>
  );
}
