import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { IntegrationSyncButton, WebhookCreateForm } from "@/components/automation/automation-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listIntegrationLogs, listIntegrations, listWebhooks } from "@/db/queries/automation";
import { automationStatusLabel, emailChannelStatus } from "@/lib/automation-constants";
import { requirePageAccess } from "@/lib/page-access";

async function IntegrationsContent() {
  const access = await requirePageAccess(["integrations.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Integrations are limited to administrators." />
      </section>
    );
  }
  const [connections, webhooks] = await Promise.all([listIntegrations(), listWebhooks()]);
  const logs = await Promise.all(connections.map((connection) => listIntegrationLogs(connection.id)));
  const email = emailChannelStatus();
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Automation"
        title="Integration center"
        description="Adapters are defined for each provider. A live sync runs only when credentials exist. Unconfigured providers stay marked as not configured."
      />
      <p className="rounded-2xl border border-border bg-card p-4 text-sm">{email.message}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        {connections.map((connection, index) => (
          <article key={connection.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">{connection.name}</h2>
                <p className="text-sm text-muted-foreground">{connection.provider}</p>
              </div>
              <Badge>{automationStatusLabel(connection.status)}</Badge>
            </div>
            {connection.lastError ? <p className="text-sm text-muted-foreground">{connection.lastError}</p> : null}
            <IntegrationSyncButton connectionId={connection.id} />
            <ul className="space-y-1 text-xs text-muted-foreground">
              {logs[index]?.slice(0, 3).map((log) => (
                <li key={log.id}>
                  {log.status}: {log.message}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      <WebhookCreateForm />
      <div>
        <h2 className="mb-3 text-lg font-semibold">Webhook endpoints</h2>
        {webhooks.length === 0 ? (
          <EmptyState title="No webhooks" description="Create an endpoint to receive signed workflow events." />
        ) : (
          <ul className="space-y-2 text-sm">
            {webhooks.map((webhook) => (
              <li key={webhook.id} className="rounded-xl border border-border bg-card p-3">
                {webhook.name} · {webhook.url}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export default function IntegrationsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <IntegrationsContent />
    </Suspense>
  );
}
