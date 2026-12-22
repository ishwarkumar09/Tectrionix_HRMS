import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { RecognitionCreateForm } from "@/components/experience/experience-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId, listEmployeeOptions } from "@/db/queries/employees";
import { listRecognitionBadges, listRecognitions } from "@/db/queries/experience";
import { formatDate } from "@/lib/format";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { getOrganizationDateFormat } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function RecognitionContent() {
  const access = await requirePageAccess(["recognition.read_self", "recognition.give"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view recognition." />
      </section>
    );
  }
  const viewer = await getEmployeeByUserId(access.user.id);
  const [feed, badges, employees, dateFormat] = await Promise.all([
    listRecognitions(),
    listRecognitionBadges(),
    listEmployeeOptions(),
    getOrganizationDateFormat(),
  ]);
  const colleagues = employees
    .filter((employee) => employee.id !== viewer?.id)
    .map((employee) => ({
      id: employee.id,
      label: `${employeeDisplayName(employee)} · ${employee.employeeCode}`,
    }));
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title="Recognition"
        description="Peer recognition and badges. Anyone with recognition access can thank a colleague."
      />
      {hasPermission(access.user, "recognition.give") ? (
        <RecognitionCreateForm
          employees={colleagues}
          badges={badges.map((badge) => ({ id: badge.id, label: badge.name }))}
        />
      ) : null}
      {feed.length === 0 ? (
        <EmptyState title="No recognition yet" description="Recognitions will appear here after colleagues send them." />
      ) : (
        <div className="space-y-3">
          {feed.map((row) => (
            <article key={row.id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">
                  {row.fromFirstName} {row.fromLastName} recognized {row.toFirstName} {row.toLastName}
                </p>
                {row.badgeName ? <Badge>{row.badgeName}</Badge> : null}
              </div>
              <p className="mt-2 text-sm">{row.message}</p>
              <p className="mt-2 text-xs text-muted-foreground">{formatDate(row.createdAt, dateFormat)}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default function RecognitionPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RecognitionContent />
    </Suspense>
  );
}
