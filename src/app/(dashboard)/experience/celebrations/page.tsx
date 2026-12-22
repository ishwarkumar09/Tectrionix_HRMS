import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listCelebrations } from "@/db/queries/experience";
import { upcomingCelebrations } from "@/lib/experience-constants";
import { organizationEffectiveDate } from "@/services/employees/history";
import { requirePageAccess } from "@/lib/page-access";

async function CelebrationsContent() {
  const access = await requirePageAccess(["engagement.read_self", "announcements.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view celebrations." />
      </section>
    );
  }
  const [rows, today] = await Promise.all([listCelebrations(), organizationEffectiveDate()]);
  const events = upcomingCelebrations(rows, today);
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title="Celebrations"
        description="Upcoming birthdays and work anniversaries from stored employee dates. Dates of birth stay limited to month and day."
      />
      {events.length === 0 ? (
        <EmptyState
          title="No upcoming celebrations"
          description="Birthdays and work anniversaries in the next 30 days will appear here."
        />
      ) : (
        <div className="space-y-3">
          {events.map((event) => (
            <article key={event.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
              <div>
                <p className="font-medium">{event.name}</p>
                <p className="text-sm text-muted-foreground">
                  {event.kind}
                  {event.years ? ` · ${event.years} year${event.years === 1 ? "" : "s"}` : ""}
                  {` · ${event.dateLabel}`}
                </p>
              </div>
              <Badge>{event.daysUntil === 0 ? "Today" : `In ${event.daysUntil} days`}</Badge>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default function CelebrationsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CelebrationsContent />
    </Suspense>
  );
}
