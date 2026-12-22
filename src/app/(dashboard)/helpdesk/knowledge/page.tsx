import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { KnowledgeCreateForm } from "@/components/experience/experience-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listKnowledgeArticles } from "@/db/queries/experience";
import { hasPermission } from "@/lib/permission-check";
import { experienceStatusLabel } from "@/lib/experience-constants";
import { requirePageAccess } from "@/lib/page-access";

async function KnowledgeContent() {
  const access = await requirePageAccess(["knowledge.read", "knowledge.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view the knowledge base." />
      </section>
    );
  }
  const manage = hasPermission(access.user, "knowledge.manage");
  const articles = await listKnowledgeArticles(!manage);
  const faqs = articles.filter((article) => article.isFaq && article.status === "PUBLISHED");
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title="Knowledge base"
        description="HR articles and FAQs. Employees see published articles only."
        actions={manage ? <KnowledgeCreateForm /> : null}
      />
      {faqs.length > 0 ? (
        <article className="rounded-2xl border border-border bg-card p-4">
          <h2 className="text-sm font-medium">FAQ</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {faqs.map((article) => (
              <li key={article.id}>
                <Link href={`/helpdesk/knowledge/${article.id}`} className="underline-offset-4 hover:underline">
                  {article.title}
                </Link>
              </li>
            ))}
          </ul>
        </article>
      ) : null}
      {articles.length === 0 ? (
        <EmptyState title="No articles" description="Published HR articles will appear here." />
      ) : (
        <div className="space-y-3">
          {articles.map((article) => (
            <article key={article.id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link href={`/helpdesk/knowledge/${article.id}`} className="font-medium underline-offset-4 hover:underline">
                  {article.title}
                </Link>
                <Badge>{experienceStatusLabel(article.status)}</Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {article.category}
                {article.isFaq ? " · FAQ" : ""}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default function KnowledgePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <KnowledgeContent />
    </Suspense>
  );
}
