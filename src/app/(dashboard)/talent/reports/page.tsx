import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { talentReportCounts } from "@/db/queries/talent";
import { requirePageAccess } from "@/lib/page-access";

async function TalentReportsContent() {
  const access = await requirePageAccess(["performance.manage", "reports.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Talent reports are limited to HR and reporting roles." />
      </section>
    );
  }
  
  const counts = await talentReportCounts();
  const cards = [
    { label: "Reviews", value: `${counts.reviews.finalized} / ${counts.reviews.total} finalized` },
    { label: "Goals completed", value: `${counts.goals.completed} / ${counts.goals.total}` },
    { label: "Learning completed", value: `${counts.learning.completed} / ${counts.learning.total}` },
    { label: "Skill assessments", value: String(counts.skills) },
    { label: "Critical roles", value: String(counts.criticalRoles) },
    { label: "Successors", value: String(counts.successors) },
  ];
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Performance and Development"
        title="Talent reports"
        description="Completion, learning, skills, and succession coverage from stored records. Ratings are not derived from attendance."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <div key={card.label} className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs uppercase tracking-wide text-muted">{card.label}</p>
            <p className="mt-2 text-lg font-semibold">{card.value}</p>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-border bg-card p-4">
        <p className="text-sm font-medium">Rating distribution</p>
        {counts.ratings.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No finalized ratings yet.</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm">
            {counts.ratings.map((row) => (
              <li key={String(row.rating)}>
                Rating {row.rating ?? "—"} · {row.total}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export default function TalentReportsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TalentReportsContent />
    </Suspense>
  );
}
