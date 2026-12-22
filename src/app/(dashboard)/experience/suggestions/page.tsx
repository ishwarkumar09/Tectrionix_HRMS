import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { SuggestionCreateForm, SuggestionReviewForm } from "@/components/experience/experience-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listSuggestions } from "@/db/queries/experience";
import { formatDate } from "@/lib/format";
import { getOrganizationDateFormat } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { experienceStatusLabel } from "@/lib/experience-constants";
import { requirePageAccess } from "@/lib/page-access";

async function SuggestionsContent() {
  const access = await requirePageAccess(["engagement.respond", "engagement.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view suggestions." />
      </section>
    );
  }
  const manage = hasPermission(access.user, "engagement.manage");
  const [rows, dateFormat] = await Promise.all([listSuggestions(), getOrganizationDateFormat()]);
  const visible = rows;
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title="Suggestions"
        description="Share ideas with HR. Anonymous suggestions hide the author from the employee feed."
      />
      {hasPermission(access.user, "engagement.respond") ? <SuggestionCreateForm /> : null}
      {visible.length === 0 ? (
        <EmptyState title="No suggestions" description="Submitted ideas will appear here." />
      ) : (
        <div className="space-y-3">
          {visible.map((row) => (
            <article key={row.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">{row.title}</h2>
                <Badge>{experienceStatusLabel(row.status)}</Badge>
              </div>
              <p className="text-sm">{row.body}</p>
              <p className="text-xs text-muted-foreground">
                {row.isAnonymous
                  ? "Anonymous"
                  : `${row.firstName ?? ""} ${row.lastName ?? ""}`.trim() || "Employee"}
                {" · "}
                {formatDate(row.createdAt, dateFormat)}
              </p>
              {row.reviewNotes ? <p className="text-sm text-muted-foreground">{row.reviewNotes}</p> : null}
              {manage ? <SuggestionReviewForm suggestionId={row.id} /> : null}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default function SuggestionsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SuggestionsContent />
    </Suspense>
  );
}
