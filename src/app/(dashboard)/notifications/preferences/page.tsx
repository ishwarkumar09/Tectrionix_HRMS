import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { NotificationPreferenceForm } from "@/components/automation/automation-forms";
import { PageHeader } from "@/components/ui/page-header";
import { listNotificationPreferences } from "@/db/queries/automation";
import {
  emailChannelStatus,
  NOTIFICATION_CATEGORIES,
  pushChannelStatus,
} from "@/lib/automation-constants";
import { requirePageAccess } from "@/lib/page-access";

async function PreferencesContent() {
  const access = await requirePageAccess();
  const rows = await listNotificationPreferences(access.user.id);
  const byCategory = new Map(rows.map((row) => [row.category, row]));
  const email = emailChannelStatus();
  const push = pushChannelStatus();
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Notifications"
        title="Notification preferences"
        description="Choose in-app, email, and push delivery by category. Unconfigured channels stay documented and do not send."
        actions={
          <Link href="/notifications" className="text-sm underline">
            Back to notifications
          </Link>
        }
      />
      <p className="rounded-2xl border border-border bg-card p-4 text-sm">{email.message}</p>
      <p className="rounded-2xl border border-border bg-card p-4 text-sm">{push.message}</p>
      <div className="space-y-3">
        {NOTIFICATION_CATEGORIES.map((category) => {
          const current = byCategory.get(category);
          return (
            <NotificationPreferenceForm
              key={category}
              category={category}
              inApp={current?.inApp ?? true}
              email={current?.email ?? false}
              push={current?.push ?? false}
            />
          );
        })}
      </div>
    </section>
  );
}

export default function NotificationPreferencesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PreferencesContent />
    </Suspense>
  );
}
