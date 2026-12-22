import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { listEmployeeDocuments } from "@/db/queries/employee-profile";
import { listGeneratedDocuments } from "@/db/queries/experience";
import { formatDate } from "@/lib/format";
import { getOrganizationDateFormat } from "@/lib/organization";
import { experienceStatusLabel } from "@/lib/experience-constants";
import { requirePageAccess } from "@/lib/page-access";

async function MyDocumentsContent() {
  const access = await requirePageAccess(["documents.read_self", "documents.company_read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view your documents." />
      </section>
    );
  }
  const employee = await getEmployeeByUserId(access.user.id);
  if (!employee) {
    return (
      <section className="space-y-6">
        <PageHeader title="My documents" />
        <EmptyState title="No employee record" description="Link an employee profile to see personal documents." />
      </section>
    );
  }
  const [personal, generated, dateFormat] = await Promise.all([
    listEmployeeDocuments(employee.id),
    listGeneratedDocuments(employee.id, true),
    getOrganizationDateFormat(),
  ]);
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title="My documents"
        description="Personal employee files reuse the existing employee document store. Generated letters appear after HR creates them for you."
      />
      <article className="space-y-3">
        <h2 className="text-sm font-medium">Employee documents</h2>
        {personal.length === 0 ? (
          <EmptyState title="No personal documents" description="HR uploads and your own files appear here." />
        ) : (
          personal.map((document) => (
            <div key={document.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
              <div>
                <a href={`/api/documents/${document.id}`} className="font-medium underline">
                  {document.title}
                </a>
                <p className="text-sm text-muted-foreground">
                  {document.expiresOn ? `Expires ${formatDate(document.expiresOn, dateFormat)}` : "No expiry"}
                </p>
              </div>
            </div>
          ))
        )}
      </article>
      <article className="space-y-3">
        <h2 className="text-sm font-medium">Generated letters</h2>
        {generated.length === 0 ? (
          <EmptyState title="No generated letters" description="Offer letters, contracts, and certificates generated for you appear here." />
        ) : (
          generated.map((document) => (
            <div key={document.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
              <Link href={`/documents/generated/${document.id}`} className="font-medium underline-offset-4 hover:underline">
                {document.title}
              </Link>
              <Badge>{experienceStatusLabel(document.status)}</Badge>
            </div>
          ))
        )}
      </article>
    </section>
  );
}

export default function MyDocumentsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyDocumentsContent />
    </Suspense>
  );
}
