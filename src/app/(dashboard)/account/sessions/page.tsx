import { Suspense } from "react";
import { headers } from "next/headers";
import { PageSkeleton } from "@/components/ui/skeleton";
import { SessionRevokeButton } from "@/components/readiness/session-revoke-button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listUserSessions } from "@/db/queries/readiness";
import { auth } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";

async function SessionsContent() {
  const access = await requirePageAccess();
  const current = await auth.api.getSession({ headers: await headers() });
  const [rows, timezone, dateFormat] = await Promise.all([
    listUserSessions(access.user.id),
    getOrganizationTimezone(),
    getOrganizationDateFormat(),
  ]);
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Sessions"
        description="Review signed-in devices and revoke sessions you no longer use. Session tokens are never shown."
      />
      {rows.length === 0 ? (
        <EmptyState title="No active sessions" description="Sign in again to create a new session." />
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => {
            const currentSession = current?.session.id === row.id;
            return (
              <li key={row.id} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{row.userAgent || "Unknown device"}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {row.ipAddress || "IP not recorded"} · Started {formatDateTime(row.createdAt, timezone, dateFormat)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Expires {formatDateTime(row.expiresAt, timezone, dateFormat)}
                    </p>
                  </div>
                  {currentSession ? <Badge>Current</Badge> : <SessionRevokeButton sessionId={row.id} />}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function AccountSessionsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SessionsContent />
    </Suspense>
  );
}
