import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { CompanyDocumentCreateForm } from "@/components/experience/experience-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listCompanyDocumentCategories, listCompanyDocuments } from "@/db/queries/experience";
import { formatDate } from "@/lib/format";
import { getOrganizationDateFormat } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { experienceStatusLabel } from "@/lib/experience-constants";
import { organizationEffectiveDate } from "@/services/employees/history";
import { requirePageAccess } from "@/lib/page-access";

async function CompanyDocumentsContent() {
  const access = await requirePageAccess(["documents.company_read", "documents.company_manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view company documents." />
      </section>
    );
  }
  const manage = hasPermission(access.user, "documents.company_manage");
  const [documents, categories, dateFormat, today] = await Promise.all([
    listCompanyDocuments(manage),
    listCompanyDocumentCategories(),
    getOrganizationDateFormat(),
    organizationEffectiveDate(),
  ]);
  const expiring = documents.filter(
    (document) => document.expiresOn && document.expiresOn <= today,
  );
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title="Company documents"
        description="Policies, handbooks, and shared files. Downloads go through an authenticated private route."
        actions={
          manage ? (
            <CompanyDocumentCreateForm
              categories={categories.map((category) => ({ id: category.id, label: category.name }))}
            />
          ) : null
        }
      />
      {expiring.length > 0 ? (
        <article className="rounded-2xl border border-border bg-card p-4">
          <h2 className="text-sm font-medium">Expiry dashboard</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {expiring.map((document) => (
              <li key={document.id}>
                {document.title} · expired {formatDate(document.expiresOn, dateFormat)}
              </li>
            ))}
          </ul>
        </article>
      ) : null}
      <DataTable
        tableId="company-documents"
        rows={documents}
        getRowKey={(row) => row.id}
        emptyTitle="No company documents"
        emptyDescription="HR can upload policies and handbooks here."
        columns={[
          {
            key: "title",
            header: "Document",
            render: (row) => (
              <Link href={`/documents/company/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {row.title}
              </Link>
            ),
            searchValue: (row) => row.title,
          },
          { key: "category", header: "Category", render: (row) => row.categoryName ?? "Uncategorized" },
          { key: "visibility", header: "Visibility", render: (row) => experienceStatusLabel(row.visibility) },
          { key: "version", header: "Version", render: (row) => String(row.currentVersion) },
          {
            key: "expires",
            header: "Expires",
            render: (row) => (row.expiresOn ? formatDate(row.expiresOn, dateFormat) : "—"),
          },
          {
            key: "status",
            header: "Status",
            render: (row) =>
              row.expiresOn && row.expiresOn <= today ? <Badge tone="danger">Expired</Badge> : <Badge>Current</Badge>,
          },
        ]}
      />
    </section>
  );
}

export default function CompanyDocumentsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CompanyDocumentsContent />
    </Suspense>
  );
}
