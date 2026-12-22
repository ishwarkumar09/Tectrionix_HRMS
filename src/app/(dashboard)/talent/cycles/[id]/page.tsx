import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { CycleStatusActions } from "@/components/talent/talent-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getPerformanceCycle, listPerformanceReviews } from "@/db/queries/talent";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { talentStatusLabel } from "@/lib/talent-constants";
import { requirePageAccess } from "@/lib/page-access";

async function CycleDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["performance.manage"]);
  const { id } = await params;
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Performance cycles are limited to HR." />
      </section>
    );
  }
  const cycle = await getPerformanceCycle(id);
  if (!cycle) {
    return (
      <section className="space-y-6">
        <PageHeader title="Cycle not found" />
        <EmptyState title="No cycle" description="This performance cycle does not exist." />
      </section>
    );
  }
  const reviews = await listPerformanceReviews({ cycleId: cycle.id });
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Performance and Development"
        title={cycle.name}
        description={`${talentStatusLabel(cycle.kind)} · ${cycle.startDate} to ${cycle.endDate}`}
        actions={<CycleStatusActions cycleId={cycle.id} status={cycle.status} />}
      />
      <Badge>{talentStatusLabel(cycle.status)}</Badge>
      <DataTable
        tableId="talent-cycle-reviews"
        rows={reviews}
        getRowKey={(row) => row.id}
        emptyTitle="No reviews yet"
        emptyDescription="Open the cycle to create reviews for eligible employees."
        columns={[
          {
            key: "employee",
            header: "Employee",
            render: (row) => (
              <Link href={`/talent/reviews/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {employeeDisplayName(row)}
              </Link>
            ),
            searchValue: (row) => employeeDisplayName(row),
          },
          { key: "status", header: "Status", render: (row) => talentStatusLabel(row.status) },
          {
            key: "rating",
            header: "Rating",
            render: (row) => row.overallRating ?? "—",
          },
        ]}
      />
    </section>
  );
}

export default function CycleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CycleDetailContent params={params} />
    </Suspense>
  );
}
