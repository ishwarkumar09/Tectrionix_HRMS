import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { OrganizationSettingsForm } from "@/components/settings/organization-settings-form";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getOrganizationSettings } from "@/db/queries/organization";
import {
  DATE_FORMAT_OPTIONS,
  getOrganizationTimezone,
  listSupportedTimeZones,
} from "@/lib/organization";
import { WEEK_START_OPTIONS } from "@/lib/organization-format";
import { requirePageAccess } from "@/lib/page-access";

async function SettingsContent() {
  const access = await requirePageAccess(["settings.manage"]);
  const settings = await getOrganizationSettings();
  const timezone = await getOrganizationTimezone();

  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader
          title="Access denied"
          description="You do not have permission to manage organization settings."
        />
        <EmptyState
          title="Permission required"
          description="Only administrators can change organization name, timezone, date format, and week start."
        />
      </section>
    );
  }

  if (!settings) {
    return (
      <section className="space-y-6">
        <PageHeader title="Settings" />
        <EmptyState
          title="Settings not seeded"
          description="Run the database seed to create the organization settings record."
        />
      </section>
    );
  }

  const dateFormat = DATE_FORMAT_OPTIONS.includes(
    settings.dateFormat as (typeof DATE_FORMAT_OPTIONS)[number],
  )
    ? settings.dateFormat
    : DATE_FORMAT_OPTIONS[0];

  return (
    <section className="space-y-6">
      <PageHeader
        title="Organization settings"
        description={`Dates, times, and week start follow ${timezone}. These settings apply across project and sprint planning.`}
        actions={
          <OrganizationSettingsForm
            key={`${settings.organizationName}-${settings.timezone}-${dateFormat}-${settings.weekStartsOn}-${settings.auditRetentionDays}-${settings.documentRetentionDays}`}
            organizationName={settings.organizationName}
            timezone={settings.timezone}
            dateFormat={dateFormat}
            weekStartsOn={settings.weekStartsOn}
            auditRetentionDays={settings.auditRetentionDays}
            documentRetentionDays={settings.documentRetentionDays}
            timeZones={listSupportedTimeZones([settings.timezone])}
          />
        }
      />
      <article className="max-w-2xl space-y-3 rounded-2xl border border-border bg-card p-5 text-sm">
        <p><span className="text-muted-foreground">Organization name:</span> {settings.organizationName}</p>
        <p><span className="text-muted-foreground">Timezone:</span> {settings.timezone}</p>
        <p><span className="text-muted-foreground">Date format:</span> {dateFormat}</p>
        <p>
          <span className="text-muted-foreground">Week starts on:</span>{" "}
          {WEEK_START_OPTIONS.find((option) => option.value === settings.weekStartsOn)?.label ?? "Monday"}
        </p>
        <p><span className="text-muted-foreground">Audit retention:</span> {settings.auditRetentionDays} days</p>
        <p><span className="text-muted-foreground">Document retention:</span> {settings.documentRetentionDays} days</p>
      </article>
    </section>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SettingsContent />
    </Suspense>
  );
}
