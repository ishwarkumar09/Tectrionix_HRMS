import { Suspense } from "react";
import {
  MarkAllNotificationsReadButton,
  MarkNotificationReadButton,
} from "@/components/notifications/notification-actions";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listNotificationsForUser } from "@/db/queries/leave";
import { requirePageAccess } from "@/lib/page-access";

async function NotificationsContent() {
  const access = await requirePageAccess();
  const notifications = await listNotificationsForUser(access.user.id, 50);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Notifications"
        description="In-app alerts for leave submissions and decisions."
        actions={<MarkAllNotificationsReadButton />}
      />
      {notifications.length === 0 ? (
        <EmptyState
          title="No notifications yet"
          description="Leave alerts will appear here when requests are submitted or reviewed."
        />
      ) : (
        <ul className="space-y-3">
          {notifications.map((notification) => (
            <li
              key={notification.id}
              className="rounded-2xl border border-border bg-card p-4 text-sm"
            >
              <p className="font-medium">{notification.title}</p>
              <p className="mt-1 text-muted-foreground">{notification.message}</p>
              {!notification.readAt ? (
                <div className="mt-2">
                  <MarkNotificationReadButton notificationId={notification.id} />
                </div>
              ) : (
                <p className="mt-2 text-muted-foreground">Read</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function NotificationsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading notifications...</p>}>
      <NotificationsContent />
    </Suspense>
  );
}
