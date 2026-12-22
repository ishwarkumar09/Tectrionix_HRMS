import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { listAssignedReviews, listPerformanceReviews } from "@/db/queries/talent";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { talentStatusLabel } from "@/lib/talent-constants";
import { requirePageAccess } from "@/lib/page-access";

async function MyReviewsContent() {
  const access = await requirePageAccess(["performance.read_self", "performance.review"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view performance reviews." />
      </section>
    );
  }
  const employee = await getEmployeeByUserId(access.user.id);
  if (!employee) {
    return (
      <section className="space-y-6">
        <PageHeader title="My reviews" />
        <EmptyState title="No employee record" description="Link an employee profile to complete reviews." />
      </section>
    );
  }
  const [mine, assigned] = await Promise.all([
    listPerformanceReviews({ employeeId: employee.id }),
    listAssignedReviews(employee.id),
  ]);
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Performance and Development"
        title="My reviews"
        description="Complete self-reviews and any peer, upward, or project reviews assigned to you."
      />
      <DataTable
        tableId="talent-my-reviews"
        rows={mine}
        getRowKey={(row) => row.id}
        emptyTitle="No reviews"
        emptyDescription="Reviews appear here after HR opens a cycle."
        columns={[
          {
            key: "cycle",
            header: "Cycle",
            render: (row) => (
              <Link href={`/talent/reviews/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {row.cycleName}
              </Link>
            ),
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{talentStatusLabel(row.status)}</Badge>,
          },
          { key: "rating", header: "Rating", render: (row) => row.overallRating ?? "—" },
        ]}
      />
      <PageHeader title="Assigned to me" description="Additional reviewer requests." />
      <DataTable
        tableId="talent-assigned-reviews"
        rows={assigned}
        getRowKey={(row) => `${row.id}-${row.kind}`}
        emptyTitle="No assigned reviews"
        emptyDescription="Peer, upward, and project reviews will appear here."
        columns={[
          {
            key: "employee",
            header: "Employee",
            render: (row) => (
              <Link href={`/talent/reviews/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {employeeDisplayName(row)}
              </Link>
            ),
          },
          { key: "cycle", header: "Cycle", render: (row) => row.cycleName },
          { key: "kind", header: "Kind", render: (row) => talentStatusLabel(row.kind) },
          { key: "status", header: "Reviewer status", render: (row) => talentStatusLabel(row.reviewerStatus) },
        ]}
      />
    </section>
  );
}

export default function MyReviewsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyReviewsContent />
    </Suspense>
  );
}
