import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { experienceReportCounts, listSlaPolicies } from "@/db/queries/experience";
import { experienceStatusLabel } from "@/lib/experience-constants";
import { requirePageAccess } from "@/lib/page-access";

async function ExperienceReportsContent() {
  const access = await requirePageAccess(["engagement.manage", "helpdesk.manage", "reports.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Experience reports are limited to HR." />
      </section>
    );
  }
  const [counts, sla] = await Promise.all([experienceReportCounts(), listSlaPolicies()]);
  const cards = [
    { label: "Surveys", value: `${counts.surveys.open} open / ${counts.surveys.total}` },
    { label: "Recognitions", value: String(counts.recognitions) },
    { label: "Open tickets", value: `${counts.tickets.open} / ${counts.tickets.total}` },
    { label: "Published articles", value: String(counts.articles) },
  ];
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title="Experience reports"
        description="Survey, recognition, helpdesk, and knowledge-base counts from stored records. Anonymous survey identities are never listed here."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs uppercase tracking-wide text-muted">{card.label}</p>
            <p className="mt-2 text-lg font-semibold">{card.value}</p>
          </div>
        ))}
      </div>
      <article className="rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-medium">Helpdesk SLA policies</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {sla.map((policy) => (
            <li key={policy.id}>
              {experienceStatusLabel(policy.priority)} · respond in {policy.responseHours}h · resolve in{" "}
              {policy.resolutionHours}h
            </li>
          ))}
        </ul>
      </article>
    </section>
  );
}

export default function ExperienceReportsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ExperienceReportsContent />
    </Suspense>
  );
}
