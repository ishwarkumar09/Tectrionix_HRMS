import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { QuestionCreateForm, TemplateCreateForm } from "@/components/talent/talent-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listReviewTemplates, listTemplateQuestions } from "@/db/queries/talent";
import { talentStatusLabel } from "@/lib/talent-constants";
import { requirePageAccess } from "@/lib/page-access";

async function TemplatesContent() {
  const access = await requirePageAccess(["performance.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Review templates are limited to HR." />
      </section>
    );
  }
  const templates = await listReviewTemplates();
  const withQuestions = await Promise.all(
    templates.map(async (template) => ({
      ...template,
      questions: await listTemplateQuestions(template.id),
    })),
  );
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Performance and Development"
        title="Review templates"
        description="Configure rating scales, review methods, and questions used by performance cycles."
        actions={<TemplateCreateForm />}
      />
      {withQuestions.length === 0 ? (
        <EmptyState title="No templates" description="Create a template before opening a cycle." />
      ) : (
        withQuestions.map((template) => (
          <article key={template.id} className="space-y-4 rounded-2xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold">{template.name}</h2>
                <p className="text-sm text-muted-foreground">{template.description ?? "No description"}</p>
              </div>
              <Badge>{`Scale 1–${template.ratingScaleMax}`}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {[
                template.includeSelf ? "Self" : null,
                template.includeManager ? "Manager" : null,
                template.includePeer ? "Peer" : null,
                template.includeUpward ? "Upward" : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <ul className="space-y-2 text-sm">
              {template.questions.map((question) => (
                <li key={question.id}>
                  {question.sortOrder}. {question.prompt} · {talentStatusLabel(question.kind)}
                </li>
              ))}
            </ul>
            <QuestionCreateForm templateId={template.id} />
          </article>
        ))
      )}
    </section>
  );
}

export default function TemplatesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TemplatesContent />
    </Suspense>
  );
}
