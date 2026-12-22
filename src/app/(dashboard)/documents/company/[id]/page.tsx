import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { CompanyDocumentVersionForm } from "@/components/experience/experience-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getCompanyDocument, listCompanyDocumentVersions } from "@/db/queries/experience";
import { canReadCompanyDocument } from "@/lib/experience-access";
import { formatDate } from "@/lib/format";
import { getOrganizationDateFormat } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { experienceStatusLabel } from "@/lib/experience-constants";
import { requirePageAccess } from "@/lib/page-access";

async function CompanyDocumentDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["documents.company_read", "documents.company_manage"]);
  const { id } = await params;
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot open this document." />
      </section>
    );
  }
  const document = await getCompanyDocument(id);
  if (!document || !canReadCompanyDocument(access.user, document)) {
    return (
      <section className="space-y-6">
        <PageHeader title="Document not found" />
        <EmptyState title="No document" description="This document is unavailable or restricted." />
      </section>
    );
  }
  const [versions, dateFormat] = await Promise.all([
    listCompanyDocumentVersions(document.id),
    getOrganizationDateFormat(),
  ]);
  const manage = hasPermission(access.user, "documents.company_manage");
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title={document.title}
        description={`Version ${document.currentVersion} · ${experienceStatusLabel(document.visibility)}`}
      />
      <div className="flex flex-wrap gap-2">
        <Badge>{experienceStatusLabel(document.visibility)}</Badge>
        {document.expiresOn ? <Badge>Expires {formatDate(document.expiresOn, dateFormat)}</Badge> : null}
      </div>
      {manage ? <CompanyDocumentVersionForm documentId={document.id} /> : null}
      <article className="rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-medium">Version history</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {versions.map((version) => (
            <li key={version.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>
                v{version.version} · {version.fileName} · {formatDate(version.createdAt, dateFormat)}
              </span>
              <a href={`/api/company-documents/${version.id}`} className="underline">
                Download
              </a>
            </li>
          ))}
        </ul>
      </article>
    </section>
  );
}

export default function CompanyDocumentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CompanyDocumentDetailContent params={params} />
    </Suspense>
  );
}
