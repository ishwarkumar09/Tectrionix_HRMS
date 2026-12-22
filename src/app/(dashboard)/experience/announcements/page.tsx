import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  AnnouncementArchiveButton,
  AnnouncementCreateForm,
  AnnouncementPublishButton,
} from "@/components/experience/experience-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listAnnouncements } from "@/db/queries/experience";
import { formatDate } from "@/lib/format";
import { getOrganizationDateFormat } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { experienceStatusLabel } from "@/lib/experience-constants";
import { requirePageAccess } from "@/lib/page-access";

async function AnnouncementsContent() {
  const access = await requirePageAccess(["announcements.read", "announcements.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view announcements." />
      </section>
    );
  }
  const manage = hasPermission(access.user, "announcements.manage");
  const [rows, dateFormat] = await Promise.all([
    listAnnouncements(!manage),
    getOrganizationDateFormat(),
  ]);
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title="Announcements"
        description="Company updates published by HR. Employees see published announcements only."
        actions={manage ? <AnnouncementCreateForm /> : null}
      />
      {rows.length === 0 ? (
        <EmptyState title="No announcements" description="Published company updates will appear here." />
      ) : (
        <div className="space-y-4">
          {rows.map((row) => (
            <article key={row.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">{row.title}</h2>
                  <p className="text-xs text-muted-foreground">
                    {row.publishedAt
                      ? formatDate(row.publishedAt, dateFormat)
                      : formatDate(row.createdAt, dateFormat)}
                  </p>
                </div>
                <Badge>{experienceStatusLabel(row.status)}</Badge>
              </div>
              <p className="whitespace-pre-wrap text-sm">{row.body}</p>
              {manage ? (
                <div className="flex flex-wrap gap-2">
                  {row.status !== "PUBLISHED" ? <AnnouncementPublishButton id={row.id} /> : null}
                  {row.status !== "ARCHIVED" ? <AnnouncementArchiveButton id={row.id} /> : null}
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default function AnnouncementsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AnnouncementsContent />
    </Suspense>
  );
}
