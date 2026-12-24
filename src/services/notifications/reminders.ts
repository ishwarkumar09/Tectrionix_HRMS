import { listDueSoonIssues } from "@/db/queries/notifications";
import { getLocalWorkDate } from "@/lib/dates";
import { notificationDedupeKey, writeNotification } from "@/lib/notifications";
import { getOrganizationTimezone } from "@/lib/organization";

function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export async function runNotificationReminders(now = new Date()) {
  const timezone = await getOrganizationTimezone();
  const today = getLocalWorkDate(now, timezone);
  const until = addDays(today, 1);
  const dueIssues = await listDueSoonIssues(today, until);

  for (const issue of dueIssues) {
    if (!issue.assigneeId || !issue.dueDate) {
      continue;
    }
    const overdue = issue.dueDate < today;
    await writeNotification({
      userId: issue.assigneeId,
      type: overdue ? "issue.overdue" : "issue.due_soon",
      title: overdue ? "Issue overdue" : "Issue due soon",
      message: `${issue.issueKey} · ${issue.title} is ${overdue ? "overdue" : "due"} on ${issue.dueDate}.`,
      entityType: "issue",
      entityId: issue.id,
      projectId: issue.projectId,
      dedupeKey: notificationDedupeKey(
        overdue ? "issue.overdue" : "issue.due_soon",
        issue.id,
        issue.dueDate,
      ),
    });
  }
}
