import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { PostingCreateForm, PostingStatusButtons } from "@/components/hiring/hiring-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listPostings, listRequisitions } from "@/db/queries/hiring";
import { formatDate } from "@/lib/format";
import { hiringStatusLabel } from "@/lib/hiring-constants";
import { getOrganizationDateFormat } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function PostingsContent() {
  const access = await requirePageAccess(["hiring.read", "hiring.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Hiring records are limited to authorized roles." />
      </section>
    );
  }

  const canManage = hasPermission(access.user, "hiring.manage");
  const [rows, requisitions, dateFormat] = await Promise.all([
    listPostings(),
    listRequisitions(),
    getOrganizationDateFormat(),
  ]);
  const approved = requisitions.filter((row) => row.status === "APPROVED");

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Hiring"
        title="Job postings"
        description="Openings created from approved requisitions."
        actions={
          canManage ? (
            <PostingCreateForm requisitions={approved.map((row) => ({ id: row.id, label: row.title }))} />
          ) : null
        }
      />
      <DataTable
        tableId="hiring-postings"
        rows={rows}
        getRowKey={(row) => row.id}
        emptyTitle="No postings yet"
        emptyDescription="Create a posting from an approved requisition."
        columns={[
          { key: "title", header: "Title", render: (row) => row.title, searchValue: (row) => row.title },
          { key: "requisition", header: "Requisition", render: (row) => row.requisitionTitle },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{hiringStatusLabel(row.status)}</Badge>,
          },
          {
            key: "closes",
            header: "Closes",
            render: (row) => (row.closesOn ? formatDate(row.closesOn, dateFormat) : "Open"),
          },
          {
            key: "actions",
            header: "Actions",
            render: (row) => (canManage ? <PostingStatusButtons postingId={row.id} status={row.status} /> : "—"),
          },
        ]}
      />
    </section>
  );
}

export default function PostingsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PostingsContent />
    </Suspense>
  );
}
