import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import {
  MarkAllNotificationsReadButton,
  MarkNotificationReadButton,
} from "@/components/notifications/notification-actions";
import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { listNotificationsForUser } from "@/db/queries/notifications";
import { formatDateTime, formatDatesInText } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";
import { runNotificationReminders } from "@/services/notifications/reminders";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function NotificationsContent({ searchParams }: { searchParams: SearchParams }) {
  const access = await requirePageAccess();
  await runNotificationReminders();
  const raw = await searchParams;
  const status = firstValue(raw.status) ?? "";
  const notifications = await listNotificationsForUser(access.user.id, 50);
  const filtered = notifications.filter((notification) => {
    if (status === "unread") {
      return !notification.readAt;
    }
    if (status === "read") {
      return Boolean(notification.readAt);
    }
    return true;
  });
  const timezone = await getOrganizationTimezone();
  const dateFormat = await getOrganizationDateFormat();

  return (
    <section className="space-y-6">
      <PageHeader
        title="Notifications"
        description="In-app alerts for leave, attendance, issues, sprints, and reminders."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/notifications/preferences" className="text-sm underline">
              Preferences
            </Link>
            <MarkAllNotificationsReadButton />
          </div>
        }
      />
      <form>
        <FilterBar>
          <select
            name="status"
            defaultValue={status === "unread" || status === "read" ? status : ""}
            aria-label="Read status"
            className={filterControlClassName}
          >
            <option value="">All notifications</option>
            <option value="unread">Unread</option>
            <option value="read">Read</option>
          </select>
          <button type="submit" className={buttonClassName({ variant: "secondary", className: "shrink-0" })}>
            Apply
          </button>
        </FilterBar>
      </form>
      {filtered.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          {filtered.length} notification{filtered.length === 1 ? "" : "s"}
          {status ? ` · ${status}` : ""}
        </p>
      ) : null}
      {filtered.length === 0 ? (
        <EmptyState
          title={notifications.length === 0 ? "No notifications yet" : "No matching notifications"}
          description={
            notifications.length === 0
              ? "Alerts will appear here when work, leave, or attendance events need your attention."
              : "Try a different read status filter."
          }
        />
      ) : (
        <ul className="space-y-3">
          {filtered.map((notification) => (
            <li
              key={notification.id}
              className="rounded-2xl border border-border bg-card p-4 text-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <Link href={notification.href} className="font-medium underline">
                  {notification.title}
                </Link>
                <Badge tone={notification.readAt ? "neutral" : "strong"}>
                  {notification.readAt ? "Read" : "Unread"}
                </Badge>
              </div>
              <p className="mt-1 text-muted-foreground">
                {formatDatesInText(notification.message, dateFormat)}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                {formatDateTime(notification.createdAt, timezone, dateFormat)}
              </p>
              {!notification.readAt ? (
                <div className="mt-2">
                  <MarkNotificationReadButton notificationId={notification.id} />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function NotificationsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NotificationsContent searchParams={searchParams} />
    </Suspense>
  );
}
