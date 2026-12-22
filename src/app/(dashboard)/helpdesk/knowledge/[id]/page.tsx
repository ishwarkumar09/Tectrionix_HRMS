import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { KnowledgePublishButton } from "@/components/experience/experience-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getKnowledgeArticle } from "@/db/queries/experience";
import { hasPermission } from "@/lib/permission-check";
import { experienceStatusLabel } from "@/lib/experience-constants";
import { requirePageAccess } from "@/lib/page-access";

async function KnowledgeDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["knowledge.read", "knowledge.manage"]);
  const { id } = await params;
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot open this article." />
      </section>
    );
  }
  const article = await getKnowledgeArticle(id);
  const manage = hasPermission(access.user, "knowledge.manage");
  if (!article || (!manage && article.status !== "PUBLISHED")) {
    return (
      <section className="space-y-6">
        <PageHeader title="Article not found" />
        <EmptyState title="No article" description="This article is unavailable." />
      </section>
    );
  }
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title={article.title}
        description={`${article.category}${article.isFaq ? " · FAQ" : ""}`}
        actions={manage && article.status !== "PUBLISHED" ? <KnowledgePublishButton id={article.id} /> : null}
      />
      <Badge>{experienceStatusLabel(article.status)}</Badge>
      <article className="rounded-2xl border border-border bg-card p-4">
        <p className="whitespace-pre-wrap text-sm">{article.body}</p>
      </article>
    </section>
  );
}

export default function KnowledgeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <KnowledgeDetailContent params={params} />
    </Suspense>
  );
}
