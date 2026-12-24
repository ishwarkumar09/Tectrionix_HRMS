import { listProjectMembers } from "@/db/queries/projects";
import { listIssueWatchers } from "@/db/queries/work";
import {
  extractMentionTokens,
  notificationDedupeKey,
  writeNotification,
  writeNotifications,
} from "@/lib/notifications";
import { issueStatusMessage, issueUpdateMessage } from "@/lib/issue-change-summary";

async function issueRecipientIds(input: {
  actorId: string;
  issueId: string;
  assigneeId: string | null;
  reporterId: string;
}) {
  const watchers = await listIssueWatchers(input.issueId);
  const recipients = new Set(
    [input.assigneeId, input.reporterId, ...watchers.map((watcher) => watcher.userId)].filter(
      (id): id is string => Boolean(id),
    ),
  );
  recipients.delete(input.actorId);
  return [...recipients];
}

export async function notifyIssueAssigned(input: {
  actorId: string;
  actorName?: string;
  issueId: string;
  projectId?: string;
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
    projectId: input.projectId,
    dedupeKey: notificationDedupeKey("issue.assigned", input.issueId, input.assigneeId),
  });
}

export async function notifyIssueUpdated(input: {
  actorId: string;
  actorName: string;
  issueId: string;
  projectId: string;
  issueKey: string;
  title: string;
  assigneeId: string | null;
  reporterId: string;
  fields: string[];
}) {
  if (input.fields.length === 0) {
    return;
  }
  const recipients = await issueRecipientIds(input);
  const message = issueUpdateMessage(input);
  await writeNotifications(
    recipients.map((userId) => ({
      userId,
      type: "issue.updated",
      title: `${input.issueKey} updated`,
      message,
      entityType: "issue",
      entityId: input.issueId,
      projectId: input.projectId,
      dedupeKey: notificationDedupeKey(
        "issue.updated",
        input.issueId,
        `${userId}:${input.fields.join(",")}:${Date.now()}`,
      ),
    })),
  );
}

export async function notifyIssueStatusChanged(input: {
  actorId: string;
  actorName?: string;
  issueId: string;
  projectId?: string;
  issueKey: string;
  title: string;
  assigneeId: string | null;
  reporterId: string;
  fromStatusId: string;
  toStatusId: string;
  fromStatusName?: string;
  toStatusName: string;
}) {
  if (input.fromStatusId === input.toStatusId) {
    return;
  }
  const recipients = await issueRecipientIds(input);
  const message = input.fromStatusName
    ? issueStatusMessage({
        actorName: input.actorName ?? "Someone",
        issueKey: input.issueKey,
        title: input.title,
        fromStatusName: input.fromStatusName,
        toStatusName: input.toStatusName,
      })
    : `${input.issueKey} · ${input.title} moved to ${input.toStatusName}.`;
  await writeNotifications(
    recipients.map((userId) => ({
      userId,
      type: "issue.status_changed",
      title: `${input.issueKey} stage changed`,
      message,
      entityType: "issue",
      entityId: input.issueId,
      projectId: input.projectId,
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
  const recipients = await issueRecipientIds(input);

  await writeNotifications(
    recipients.map((userId) => ({
      userId,
      type: "issue.commented",
      title: "New issue comment",
      message: `${input.actorName} commented on ${input.issueKey} · ${input.title}.`,
      entityType: "issue",
      entityId: input.issueId,
      projectId: input.projectId,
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
      projectId: input.projectId,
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
        projectId: input.projectId,
        dedupeKey: notificationDedupeKey(input.type, input.sprintId),
      })),
  );
}
