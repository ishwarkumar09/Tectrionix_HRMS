import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { listPerformanceReviews } from "@/db/queries/talent";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { hasPermission } from "@/lib/permission-check";
import { talentStatusLabel } from "@/lib/talent-constants";
import { requirePageAccess } from "@/lib/page-access";

async function ReviewsContent() {
  const access = await requirePageAccess(["performance.review", "performance.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Team reviews are limited to managers and HR." />
      </section>
    );
  }
  const manage = hasPermission(access.user, "performance.manage");
  const viewer = await getEmployeeByUserId(access.user.id);
  const links = manage ? [] : await listManagerLinks();
  const visible = manage ? null : visibleEmployeeIds(access.user, viewer?.id ?? null, links);
  const reviews = await listPerformanceReviews(
    manage ? undefined : { employeeIds: visible ? [...visible] : [] },
  );
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Performance and Development"
        title="Reviews"
        description="Manager and HR review queue. Overall ratings come from the configured cycle, not attendance."
      />
      <DataTable
        tableId="talent-reviews"
        rows={reviews}
        getRowKey={(row) => row.id}
        emptyTitle="No reviews"
        emptyDescription="Open a cycle to generate reviews."
        columns={[
          {
            key: "employee",
            header: "Employee",
            render: (row) => (
              <Link href={`/talent/reviews/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {employeeDisplayName(row)}
              </Link>
            ),
            searchValue: (row) => `${employeeDisplayName(row)} ${row.cycleName}`,
          },
          { key: "cycle", header: "Cycle", render: (row) => row.cycleName },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{talentStatusLabel(row.status)}</Badge>,
          },
          { key: "rating", header: "Rating", render: (row) => row.overallRating ?? "—" },
        ]}
      />
    </section>
  );
}

export default function ReviewsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReviewsContent />
    </Suspense>
  );
}
