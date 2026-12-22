import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listRecentErrorEvents, pingDatabase, runIntegrityChecks } from "@/db/queries/readiness";
import { getOrganizationSettings } from "@/db/queries/organization";
import { formatDateTime } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";

async function SystemContent() {
  const access = await requirePageAccess(["settings.manage", "audit.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="System status is limited to administrators and auditors." />
      </section>
    );
  }
  let database = "up";
  try {
    await pingDatabase();
  } catch {
    database = "down";
  }
  const [checks, errors, settings, timezone, dateFormat] = await Promise.all([
    runIntegrityChecks(),
    listRecentErrorEvents(),
    getOrganizationSettings(),
    getOrganizationTimezone(),
    getOrganizationDateFormat(),
  ]);
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="System status"
        description="Live database health, integrity checks, retention settings, and sanitized application errors."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Database</p>
          <p className="mt-2 text-lg font-semibold">{database === "up" ? "Reachable" : "Unavailable"}</p>
        </article>
        <article className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Health endpoint</p>
          <p className="mt-2 text-lg font-semibold">/api/health</p>
        </article>
        <article className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Audit retention</p>
          <p className="mt-2 text-lg font-semibold">{settings?.auditRetentionDays ?? 2555} days</p>
        </article>
        <article className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Document retention</p>
          <p className="mt-2 text-lg font-semibold">{settings?.documentRetentionDays ?? 2555} days</p>
        </article>
      </div>
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Integrity checks</h2>
        {checks.map((check) => (
          <article key={check.key} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-border bg-card p-4">
            <div>
              <p className="font-medium">{check.label}</p>
              <p className="text-sm text-muted-foreground">{check.detail}</p>
            </div>
            <Badge tone={check.ok ? "neutral" : "strong"}>{check.ok ? "Passed" : "Needs attention"}</Badge>
          </article>
        ))}
      </div>
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Recent errors</h2>
        {errors.length === 0 ? (
          <EmptyState title="No recorded errors" description="Sanitized client and health errors will appear here." />
        ) : (
          <ul className="space-y-3">
            {errors.map((event) => (
              <li key={event.id} className="rounded-2xl border border-border bg-card p-4 text-sm">
                <p className="font-medium">{event.message}</p>
                <p className="mt-1 text-muted-foreground">
                  {event.path ?? "Unknown path"} · {formatDateTime(event.createdAt, timezone, dateFormat)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export default function SystemStatusPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SystemContent />
    </Suspense>
  );
}
