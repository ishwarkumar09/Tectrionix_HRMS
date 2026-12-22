import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listGeneratedDocuments } from "@/db/queries/experience";
import { experienceStatusLabel } from "@/lib/experience-constants";
import { requirePageAccess } from "@/lib/page-access";

async function GeneratedDocumentsContent() {
  const access = await requirePageAccess(["documents.generate"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Generated documents are limited to HR." />
      </section>
    );
  }
  const documents = await listGeneratedDocuments();
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title="Generated documents"
        description="Letters generated from templates, with approval and employee acknowledgement."
      />
      <DataTable
        tableId="generated-documents"
        rows={documents}
        getRowKey={(row) => row.id}
        emptyTitle="No generated documents"
        emptyDescription="Generate a letter from a template to see it here."
        columns={[
          {
            key: "title",
            header: "Document",
            render: (row) => (
              <Link href={`/documents/generated/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {row.title}
              </Link>
            ),
            searchValue: (row) => `${row.title} ${row.firstName} ${row.lastName}`,
          },
          {
            key: "employee",
            header: "Employee",
            render: (row) => `${row.firstName} ${row.lastName}`,
          },
          { key: "template", header: "Template", render: (row) => row.templateName ?? "—" },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{experienceStatusLabel(row.status)}</Badge>,
          },
        ]}
      />
    </section>
  );
}

export default function GeneratedDocumentsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <GeneratedDocumentsContent />
    </Suspense>
  );
}
