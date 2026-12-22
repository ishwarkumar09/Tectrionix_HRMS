import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  DocumentTemplateCreateForm,
  GenerateDocumentForm,
} from "@/components/experience/experience-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listEmployeeOptions } from "@/db/queries/employees";
import { listDocumentTemplates } from "@/db/queries/experience";
import { signatureProviderStatus } from "@/lib/esignature";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { experienceStatusLabel } from "@/lib/experience-constants";
import { requirePageAccess } from "@/lib/page-access";

async function TemplatesContent() {
  const access = await requirePageAccess(["documents.generate"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Document generation is limited to HR." />
      </section>
    );
  }
  const [templates, employees] = await Promise.all([listDocumentTemplates(), listEmployeeOptions()]);
  const signature = signatureProviderStatus();
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title="Document templates"
        description="Generate letters from templates with employee fields. Signing uses a local acknowledgement until an external e-signature provider is configured."
        actions={<DocumentTemplateCreateForm />}
      />
      <p className="text-sm text-muted-foreground">{signature.message}</p>
      <GenerateDocumentForm
        templates={templates.map((template) => ({ id: template.id, label: template.name }))}
        employees={employees.map((employee) => ({
          id: employee.id,
          label: `${employeeDisplayName(employee)} · ${employee.employeeCode}`,
        }))}
      />
      {templates.length === 0 ? (
        <EmptyState title="No templates" description="Create a template before generating documents." />
      ) : (
        templates.map((template) => (
          <article key={template.id} className="space-y-2 rounded-2xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">{template.name}</h2>
              <Badge>{experienceStatusLabel(template.kind)}</Badge>
            </div>
            <pre className="whitespace-pre-wrap text-sm text-muted-foreground">{template.body}</pre>
          </article>
        ))
      )}
    </section>
  );
}

export default function DocumentTemplatesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TemplatesContent />
    </Suspense>
  );
}
