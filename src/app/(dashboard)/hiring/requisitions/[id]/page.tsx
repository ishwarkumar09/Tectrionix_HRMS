import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { PostingCreateForm, RequisitionStatusForm } from "@/components/hiring/hiring-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getRequisition, listPostings } from "@/db/queries/hiring";
import { hiringStatusLabel } from "@/lib/hiring-constants";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";
import { employmentTypeLabel, workLocationLabel } from "@/lib/status-labels";

async function RequisitionDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["hiring.read", "hiring.manage"]);
  const { id } = await params;
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Hiring records are limited to authorized roles." />
      </section>
    );
  }

  const requisition = await getRequisition(id);
  if (!requisition) {
    return (
      <section className="space-y-6">
        <PageHeader title="Requisition not found" />
        <EmptyState title="Missing record" description="This requisition is no longer available." />
      </section>
    );
  }

  const postings = (await listPostings()).filter((row) => row.requisitionId === requisition.id);
  const canManage = hasPermission(access.user, "hiring.manage");

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Hiring"
        title={requisition.title}
        description={`${employmentTypeLabel(requisition.employmentType)} · ${workLocationLabel(requisition.workLocation)} · ${requisition.openings} opening${requisition.openings === 1 ? "" : "s"}`}
        actions={canManage ? <RequisitionStatusForm requisitionId={requisition.id} status={requisition.status} /> : null}
      />
      <div className="rounded-2xl border border-border bg-card p-4 text-sm">
        <p>
          Status: <Badge>{hiringStatusLabel(requisition.status)}</Badge>
        </p>
        {requisition.reason ? <p className="mt-2 text-muted-foreground">{requisition.reason}</p> : null}
      </div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Postings</h2>
        {canManage && requisition.status === "APPROVED" ? (
          <PostingCreateForm requisitions={[{ id: requisition.id, label: requisition.title }]} />
        ) : null}
      </div>
      {postings.length === 0 ? (
        <EmptyState title="No postings" description="Approve this requisition, then create a posting." />
      ) : (
        <ul className="space-y-2">
          {postings.map((posting) => (
            <li key={posting.id} className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
              <Link href="/hiring/postings" className="font-medium underline-offset-4 hover:underline">
                {posting.title}
              </Link>
              <span className="ml-2 text-muted-foreground">{hiringStatusLabel(posting.status)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function RequisitionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RequisitionDetailContent params={params} />
    </Suspense>
  );
}
