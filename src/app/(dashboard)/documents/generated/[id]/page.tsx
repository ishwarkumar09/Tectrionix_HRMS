import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { GeneratedDocumentActions, SignDocumentForm } from "@/components/experience/experience-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId, getEmployeeRecord } from "@/db/queries/employees";
import { getGeneratedDocument } from "@/db/queries/experience";
import { canReadGeneratedDocument } from "@/lib/experience-access";
import { signatureProviderStatus } from "@/lib/esignature";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { hasPermission } from "@/lib/permission-check";
import { experienceStatusLabel } from "@/lib/experience-constants";
import { requirePageAccess } from "@/lib/page-access";

async function GeneratedDocumentDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["documents.generate", "documents.company_read"]);
  const { id } = await params;
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot open this document." />
      </section>
    );
  }
  const document = await getGeneratedDocument(id);
  if (!document || !(await canReadGeneratedDocument(access.user, document))) {
    return (
      <section className="space-y-6">
        <PageHeader title="Document not found" />
        <EmptyState title="No document" description="This generated document is unavailable." />
      </section>
    );
  }
  const employee = await getEmployeeRecord(document.employeeId);
  const viewer = await getEmployeeByUserId(access.user.id);
  const manage = hasPermission(access.user, "documents.generate");
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title={document.title}
        description={employee ? employeeDisplayName(employee) : "Generated letter"}
        actions={manage ? <GeneratedDocumentActions documentId={document.id} status={document.status} /> : null}
      />
      <Badge>{experienceStatusLabel(document.status)}</Badge>
      <article className="rounded-2xl border border-border bg-card p-4">
        <p className="whitespace-pre-wrap text-sm">{document.body}</p>
        <p className="mt-3 text-sm">
          <a href={`/api/generated-documents/${document.id}`} className="underline">
            Download PDF
          </a>
        </p>
      </article>
      <p className="text-sm text-muted-foreground">{signatureProviderStatus().message}</p>
      {viewer?.id === document.employeeId && document.status === "APPROVED" ? (
        <SignDocumentForm documentId={document.id} />
      ) : null}
      {document.signedName ? (
        <p className="text-sm text-muted-foreground">Acknowledged by {document.signedName}</p>
      ) : null}
    </section>
  );
}

export default function GeneratedDocumentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <GeneratedDocumentDetailContent params={params} />
    </Suspense>
  );
}
