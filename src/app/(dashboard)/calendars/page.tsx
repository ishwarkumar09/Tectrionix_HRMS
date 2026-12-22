import { Suspense } from "react";
import Link from "next/link";
import { DisconnectCalendarButton } from "@/components/meetings/meeting-forms";
import { buttonClassName } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { listCalendarConnections } from "@/db/queries/meetings";
import { requirePageAccess } from "@/lib/page-access";
import { googleCalendarConfigured } from "@/services/calendar/google";
import { microsoftCalendarConfigured } from "@/services/calendar/microsoft";

async function CalendarsContent() {
  const access = await requirePageAccess(["projects.read", "issues.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to manage calendars." />
      </section>
    );
  }
  const connections = await listCalendarConnections(access.user.id);
  const google = connections.find((row) => row.provider === "GOOGLE");
  const microsoft = connections.find((row) => row.provider === "MICROSOFT");

  return (
    <section className="space-y-6">
      <PageHeader
        title="Calendar connections"
        description="Meetings work on the internal calendar. Google and Microsoft stay disconnected until credentials and OAuth succeed."
      />
      <article className="space-y-3 rounded-2xl border border-border p-5">
        <h2 className="font-medium">Google Calendar</h2>
        <p className="text-sm text-muted-foreground">
          {googleCalendarConfigured()
            ? google?.status === "CONNECTED"
              ? `Connected as ${google.accountEmail ?? "Google account"}`
              : "Credentials are configured. Connect to authorize event access."
            : "Google Calendar credentials are not configured. Integration is not operational."}
        </p>
        {googleCalendarConfigured() && google?.status !== "CONNECTED" ? (
          <Link href="/api/calendar/google/start" className={buttonClassName()}>
            Connect Google Calendar
          </Link>
        ) : null}
        {google?.status === "CONNECTED" ? <DisconnectCalendarButton provider="GOOGLE" /> : null}
      </article>
      <article className="space-y-3 rounded-2xl border border-border p-5">
        <h2 className="font-medium">Microsoft Outlook</h2>
        <p className="text-sm text-muted-foreground">
          {microsoftCalendarConfigured()
            ? microsoft?.status === "CONNECTED"
              ? `Connected as ${microsoft.accountEmail ?? "Microsoft account"}`
              : "Credentials are configured. Connect to authorize event access."
            : "Microsoft Calendar credentials are not configured. Integration is not operational."}
        </p>
        {microsoftCalendarConfigured() && microsoft?.status !== "CONNECTED" ? (
          <Link href="/api/calendar/microsoft/start" className={buttonClassName()}>
            Connect Microsoft Calendar
          </Link>
        ) : null}
        {microsoft?.status === "CONNECTED" ? <DisconnectCalendarButton provider="MICROSOFT" /> : null}
      </article>
    </section>
  );
}

export default function CalendarsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CalendarsContent />
    </Suspense>
  );
}
