import { getEmployeeByUserId, getEmployeeRecord } from "@/db/queries/employees";
import { listProjectMembers } from "@/db/queries/projects";
import { listUserIdsWithPermission } from "@/db/queries/notifications";
import {
  extractMentionTokens,
  notificationDedupeKey,
  writeNotification,
  writeNotifications,
} from "@/lib/notifications";

export async function notifyIssueAssigned(input: {
  actorId: string;
  issueId: string;
  issueKey: string;
  title: string;
  assigneeId: string | null;
}) {
  if (!input.assigneeId || input.assigneeId === input.actorId) {
    return;
  }
  await writeNotification({
    userId: input.assigneeId,
    type: "issue.assigned",
    title: "Issue assigned",
    message: `${input.issueKey} · ${input.title} was assigned to you.`,
    entityType: "issue",
    entityId: input.issueId,
    dedupeKey: notificationDedupeKey("issue.assigned", input.issueId, input.assigneeId),
  });
}

export async function notifyIssueStatusChanged(input: {
  actorId: string;
  issueId: string;
  issueKey: string;
  title: string;
  assigneeId: string | null;
  reporterId: string;
  fromStatusId: string;
  toStatusId: string;
  toStatusName: string;
}) {
  if (input.fromStatusId === input.toStatusId) {
    return;
  }
  const recipients = new Set(
    [input.assigneeId, input.reporterId].filter((id): id is string => Boolean(id)),
  );
  recipients.delete(input.actorId);
  await writeNotifications(
    [...recipients].map((userId) => ({
      userId,
      type: "issue.status_changed",
      title: "Issue status changed",
      message: `${input.issueKey} · ${input.title} moved to ${input.toStatusName}.`,
      entityType: "issue",
      entityId: input.issueId,
      dedupeKey: notificationDedupeKey(
        "issue.status_changed",
        input.issueId,
        `${input.fromStatusId}:${input.toStatusId}`,
      ),
    })),
  );
}

export async function notifyIssueCommented(input: {
  actorId: string;
  actorName: string;
  commentId: string;
  issueId: string;
  issueKey: string;
  title: string;
  assigneeId: string | null;
  reporterId: string;
  projectId: string;
  body: string;
}) {
  const recipients = new Set(
    [input.assigneeId, input.reporterId].filter((id): id is string => Boolean(id)),
  );
  recipients.delete(input.actorId);

  await writeNotifications(
    [...recipients].map((userId) => ({
      userId,
      type: "issue.commented",
      title: "New issue comment",
      message: `${input.actorName} commented on ${input.issueKey} · ${input.title}.`,
      entityType: "issue",
      entityId: input.issueId,
      dedupeKey: notificationDedupeKey("issue.commented", input.commentId, userId),
    })),
  );

  const tokens = extractMentionTokens(input.body);
  if (tokens.length === 0) {
    return;
  }
  const members = await listProjectMembers(input.projectId);
  const users = members.map((member) => ({
    id: member.userId,
    name: member.name,
    email: member.email,
  }));
  for (const mentioned of users) {
    const email = mentioned.email.toLowerCase();
    const local = email.split("@")[0] ?? "";
    const nameToken = mentioned.name.toLowerCase().replaceAll(" ", "");
    if (
      mentioned.id === input.actorId ||
      (!tokens.includes(email) && !tokens.includes(local) && !tokens.includes(nameToken))
    ) {
      continue;
    }
    await writeNotification({
      userId: mentioned.id,
      type: "issue.mentioned",
      title: "You were mentioned",
      message: `${input.actorName} mentioned you on ${input.issueKey} · ${input.title}.`,
      entityType: "issue",
      entityId: input.issueId,
      dedupeKey: notificationDedupeKey("issue.mentioned", input.commentId, mentioned.id),
    });
  }
}

export async function notifySprintEvent(input: {
  actorId: string;
  projectId: string;
  sprintId: string;
  sprintName: string;
  type: "sprint.started" | "sprint.completed";
}) {
  const members = await listProjectMembers(input.projectId);
  await writeNotifications(
    members
      .filter((member) => member.userId !== input.actorId)
      .map((member) => ({
        userId: member.userId,
        type: input.type,
        title: input.type === "sprint.started" ? "Sprint started" : "Sprint completed",
        message: `${input.sprintName} was ${input.type === "sprint.started" ? "started" : "completed"}.`,
        entityType: "sprint",
        entityId: input.sprintId,
        dedupeKey: notificationDedupeKey(input.type, input.sprintId),
      })),
  );
}

export async function notifyLeaveCancelled(input: {
  managerUserId: string | null;
  employeeName: string;
  requestId: string;
}) {
  if (!input.managerUserId) {
    return;
  }
  await writeNotification({
    userId: input.managerUserId,
    type: "leave.cancelled",
    title: "Leave cancelled",
    message: `${input.employeeName} cancelled a leave request.`,
    entityType: "leave_request",
    entityId: input.requestId,
    dedupeKey: notificationDedupeKey("leave.cancelled", input.requestId),
  });
}

export async function notifyCorrectionSubmitted(input: {
  employeeId: string;
  employeeName: string;
  requestId: string;
  workDate: string;
}) {
  const employee = await getEmployeeRecord(input.employeeId);
  const recipients = new Set<string>();
  if (employee?.managerId) {
    const manager = await getEmployeeRecord(employee.managerId);
    if (manager) {
      recipients.add(manager.userId);
    }
  }
  for (const userId of await listUserIdsWithPermission("attendance.manage")) {
    recipients.add(userId);
  }
  if (employee) {
    recipients.delete(employee.userId);
  }
  await writeNotifications(
    [...recipients].map((userId) => ({
      userId,
      type: "attendance.correction_submitted",
      title: "Attendance correction submitted",
      message: `${input.employeeName} requested a correction for ${input.workDate}.`,
      entityType: "attendance_correction_request",
      entityId: input.requestId,
      dedupeKey: notificationDedupeKey("attendance.correction_submitted", input.requestId),
    })),
  );
}

export async function notifyCorrectionReviewed(input: {
  employeeUserId: string;
  requestId: string;
  workDate: string;
  decision: "APPROVED" | "REJECTED";
}) {
  await writeNotification({
    userId: input.employeeUserId,
    type: `attendance.correction_${input.decision.toLowerCase()}`,
    title: `Attendance correction ${input.decision.toLowerCase()}`,
    message: `Your correction for ${input.workDate} was ${input.decision.toLowerCase()}.`,
    entityType: "attendance_correction_request",
    entityId: input.requestId,
    dedupeKey: notificationDedupeKey(
      `attendance.correction_${input.decision.toLowerCase()}`,
      input.requestId,
    ),
  });
}

export async function notifyAttendanceException(input: {
  employeeUserId: string;
  employeeId: string;
  employeeName: string;
  recordId: string;
  workDate: string;
  kind: "late" | "early";
}) {
  const employee = await getEmployeeRecord(input.employeeId);
  const recipients = new Set<string>();
  if (employee?.managerId) {
    const manager = await getEmployeeRecord(employee.managerId);
    if (manager) {
      recipients.add(manager.userId);
    }
  }
  for (const userId of await listUserIdsWithPermission("attendance.read_all")) {
    recipients.add(userId);
  }
  recipients.delete(input.employeeUserId);
  await writeNotifications(
    [...recipients].map((userId) => ({
      userId,
      type: `attendance.${input.kind}`,
      title: input.kind === "late" ? "Late arrival" : "Early departure",
      message: `${input.employeeName} was ${input.kind === "late" ? "late" : "early"} on ${input.workDate}.`,
      entityType: "attendance_record",
      entityId: input.recordId,
      dedupeKey: notificationDedupeKey(`attendance.${input.kind}`, input.recordId),
    })),
  );
}

export async function managerUserIdForEmployee(employeeId: string) {
  const employee = await getEmployeeRecord(employeeId);
  if (!employee?.managerId) {
    return null;
  }
  const manager = await getEmployeeRecord(employee.managerId);
  return manager?.userId ?? null;
}

export async function employeeNameByUserId(userId: string) {
  const employee = await getEmployeeByUserId(userId);
  return employee ? `${employee.firstName} ${employee.lastName}` : "A teammate";
}
