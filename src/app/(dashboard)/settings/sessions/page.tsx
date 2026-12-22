import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { SessionRevokeButton } from "@/components/readiness/session-revoke-button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { headers } from "next/headers";
import { listActiveSessions } from "@/db/queries/readiness";
import { auth } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function AdminSessionsContent() {
  const access = await requirePageAccess(["users.read", "settings.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Session administration is limited to authorized roles." />
      </section>
    );
  }
  const current = await auth.api.getSession({ headers: await headers() });
  const canRevoke = hasPermission(access.user, "users.update") || hasPermission(access.user, "settings.manage");
  const [rows, timezone, dateFormat] = await Promise.all([
    listActiveSessions(),
    getOrganizationTimezone(),
    getOrganizationDateFormat(),
  ]);
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Active sessions"
        description="Administrators can revoke another user's session. Tokens are never displayed."
      />
      {rows.length === 0 ? (
        <EmptyState title="No active sessions" description="Signed-in sessions will appear here." />
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{row.userName}</p>
                  <p className="text-sm text-muted-foreground">{row.userEmail}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {row.userAgent || "Unknown device"} · {row.ipAddress || "IP not recorded"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Started {formatDateTime(row.createdAt, timezone, dateFormat)}
                  </p>
                </div>
                {current?.session.id === row.id ? (
                  <p className="text-sm text-muted-foreground">Current session</p>
                ) : canRevoke ? (
                  <SessionRevokeButton sessionId={row.id} />
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function AdminSessionsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminSessionsContent />
    </Suspense>
  );
}
