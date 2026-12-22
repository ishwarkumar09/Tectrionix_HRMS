import { getEmployeeRecord } from "@/db/queries/employees";
import {
  listDueSoonIssues,
  listPendingLeaveApprovals,
  listUserIdsWithPermission,
} from "@/db/queries/notifications";
import { getLocalWorkDate } from "@/lib/attendance-dates";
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
  const hrApprovers = await listUserIdsWithPermission("leave.approve");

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
      dedupeKey: notificationDedupeKey(
        overdue ? "issue.overdue" : "issue.due_soon",
        issue.id,
        issue.dueDate,
      ),
    });
  }

  const pendingLeave = await listPendingLeaveApprovals();
  for (const request of pendingLeave) {
    const recipients = new Set<string>();
    if (request.managerId) {
      const manager = await getEmployeeRecord(request.managerId);
      if (manager) {
        recipients.add(manager.userId);
      }
    }
    for (const userId of hrApprovers) {
      recipients.add(userId);
    }
    recipients.delete(request.employeeUserId);

    for (const userId of recipients) {
      await writeNotification({
        userId,
        type: "leave.approval_reminder",
        title: "Leave approval reminder",
        message: `${request.firstName} ${request.lastName} still has a pending leave request starting ${request.startDate}.`,
        entityType: "leave_request",
        entityId: request.id,
        dedupeKey: notificationDedupeKey("leave.approval_reminder", request.id, today),
      });
    }
  }
}
