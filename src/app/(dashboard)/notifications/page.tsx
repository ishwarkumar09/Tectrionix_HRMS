import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { EmailPreferenceForm } from "@/components/notifications/email-preference-form";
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
import {
  getWorkEmailPreference,
  listEmailOutboxForUser,
  listNotificationsForUser,
  listRecentEmailOutbox,
} from "@/db/queries/notifications";
import { smtpStatusLabel } from "@/lib/email";
import { formatDateTime, formatDatesInText } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";
import { isProjectAdmin } from "@/lib/project-access";
import { runNotificationReminders } from "@/services/notifications/reminders";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function emailStatusLabel(status: string) {
  if (status === "SENT") return "Sent";
  if (status === "FAILED") return "Failed";
  return "Saved";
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
  const preference = await getWorkEmailPreference(access.user.id);
  const myEmails = await listEmailOutboxForUser(access.user.id, 20);
  const adminEmails = isProjectAdmin(access.user) ? await listRecentEmailOutbox(30) : [];

  return (
    <section className="space-y-6">
      <PageHeader
        title="Notifications"
        description="In-app alerts and email notifications for ticket updates and stage changes."
        actions={<MarkAllNotificationsReadButton />}
      />
      <EmailPreferenceForm enabled={preference.email} />
      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium text-muted">Email delivery</h2>
        <p className="mt-2 text-sm text-muted-foreground">{smtpStatusLabel()}</p>
      </article>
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
              ? "Alerts will appear here when issues or sprints need your attention."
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
      <article className="space-y-3">
        <h2 className="text-sm font-medium text-muted">Emails sent to you</h2>
        {myEmails.length === 0 ? (
          <EmptyState
            title="No emails yet"
            description="Ticket updates and stage changes will create email notifications here."
          />
        ) : (
          <ul className="space-y-3">
            {myEmails.map((email) => (
              <li key={email.id} className="rounded-2xl border border-border bg-card p-4 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <p className="font-medium">{email.subject}</p>
                  <Badge tone={email.status === "FAILED" ? "danger" : "neutral"}>
                    {emailStatusLabel(email.status)}
                  </Badge>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{email.body}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {email.toEmail} · {formatDateTime(email.createdAt, timezone, dateFormat)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </article>
      {isProjectAdmin(access.user) ? (
        <article className="space-y-3">
          <h2 className="text-sm font-medium text-muted">Recent email notifications</h2>
          {adminEmails.length === 0 ? (
            <p className="text-sm text-muted-foreground">No email notifications have been created yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-border">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-border bg-hover">
                  <tr>
                    <th className="px-3 py-2">Recipient</th>
                    <th className="px-3 py-2">Subject</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">When</th>
                  </tr>
                </thead>
                <tbody>
                  {adminEmails.map((email) => (
                    <tr key={email.id} className="border-b border-border">
                      <td className="px-3 py-2">
                        {email.recipientName}
                        <p className="text-xs text-muted-foreground">{email.toEmail}</p>
                      </td>
                      <td className="px-3 py-2">{email.subject}</td>
                      <td className="px-3 py-2">{emailStatusLabel(email.status)}</td>
                      <td className="px-3 py-2">
                        {formatDateTime(email.createdAt, timezone, dateFormat)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
      ) : null}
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
