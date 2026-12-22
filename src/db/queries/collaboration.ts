import { and, asc, desc, eq, gt, inArray, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activityLogs,
  announcementAcks,
  channelMembers,
  channelMessages,
  commentReactions,
  dmMembers,
  dmMessages,
  issueComments,
  issues,
  issueWatchers,
  projectAnnouncements,
  projectAttachments,
  projectChannels,
  projectMembers,
  projectWatchers,
  user,
} from "@/db/schema";

export async function listIssueCommentsDetailed(issueId: string) {
  const comments = await db
    .select({
      id: issueComments.id,
      parentId: issueComments.parentId,
      body: issueComments.body,
      authorId: issueComments.authorId,
      authorName: user.name,
      editedAt: issueComments.editedAt,
      deletedAt: issueComments.deletedAt,
      createdAt: issueComments.createdAt,
    })
    .from(issueComments)
    .innerJoin(user, eq(issueComments.authorId, user.id))
    .where(eq(issueComments.issueId, issueId))
    .orderBy(asc(issueComments.createdAt));
  const ids = comments.map((comment) => comment.id);
  const reactions =
    ids.length === 0
      ? []
      : await db
          .select({
            commentId: commentReactions.commentId,
            userId: commentReactions.userId,
            emoji: commentReactions.emoji,
          })
          .from(commentReactions)
          .where(inArray(commentReactions.commentId, ids));
  return comments.map((comment) => ({
    ...comment,
    body: comment.deletedAt ? "This comment was deleted." : comment.body,
    reactions: reactions.filter((reaction) => reaction.commentId === comment.id),
  }));
}

export async function getIssueCommentById(id: string) {
  const [row] = await db.select().from(issueComments).where(eq(issueComments.id, id)).limit(1);
  return row ?? null;
}

export async function listIssueWatcherIds(issueId: string) {
  return db
    .select({ userId: issueWatchers.userId })
    .from(issueWatchers)
    .where(eq(issueWatchers.issueId, issueId));
}

export async function listProjectChannels(projectId: string, userId: string) {
  const channels = await db
    .select()
    .from(projectChannels)
    .where(eq(projectChannels.projectId, projectId))
    .orderBy(asc(projectChannels.name));
  const memberships = await db
    .select()
    .from(channelMembers)
    .where(eq(channelMembers.userId, userId));
  const memberIds = new Set(memberships.map((row) => row.channelId));
  return channels.filter((channel) => channel.visibility === "PUBLIC" || memberIds.has(channel.id));
}

export async function getProjectChannelById(id: string) {
  const [row] = await db.select().from(projectChannels).where(eq(projectChannels.id, id)).limit(1);
  return row ?? null;
}

export async function isChannelMember(channelId: string, userId: string) {
  const [row] = await db
    .select()
    .from(channelMembers)
    .where(and(eq(channelMembers.channelId, channelId), eq(channelMembers.userId, userId)))
    .limit(1);
  return Boolean(row);
}

export async function listChannelMessages(channelId: string) {
  return db
    .select({
      id: channelMessages.id,
      parentId: channelMessages.parentId,
      body: channelMessages.body,
      authorId: channelMessages.authorId,
      authorName: user.name,
      pinnedAt: channelMessages.pinnedAt,
      editedAt: channelMessages.editedAt,
      deletedAt: channelMessages.deletedAt,
      createdAt: channelMessages.createdAt,
    })
    .from(channelMessages)
    .innerJoin(user, eq(channelMessages.authorId, user.id))
    .where(eq(channelMessages.channelId, channelId))
    .orderBy(asc(channelMessages.createdAt));
}

export async function listUserConversations(userId: string) {
  const memberships = await db
    .select({ conversationId: dmMembers.conversationId, lastReadAt: dmMembers.lastReadAt })
    .from(dmMembers)
    .where(eq(dmMembers.userId, userId));
  const ids = memberships.map((row) => row.conversationId);
  if (ids.length === 0) {
    return [];
  }
  const members = await db
    .select({
      conversationId: dmMembers.conversationId,
      userId: dmMembers.userId,
      name: user.name,
    })
    .from(dmMembers)
    .innerJoin(user, eq(dmMembers.userId, user.id))
    .where(inArray(dmMembers.conversationId, ids));
  return memberships.map((membership) => ({
    id: membership.conversationId,
    lastReadAt: membership.lastReadAt,
    members: members.filter((member) => member.conversationId === membership.conversationId),
  }));
}

export async function getConversationMembership(conversationId: string, userId: string) {
  const [row] = await db
    .select()
    .from(dmMembers)
    .where(and(eq(dmMembers.conversationId, conversationId), eq(dmMembers.userId, userId)))
    .limit(1);
  return row ?? null;
}

export async function listConversationMessages(conversationId: string) {
  return db
    .select({
      id: dmMessages.id,
      body: dmMessages.body,
      authorId: dmMessages.authorId,
      authorName: user.name,
      editedAt: dmMessages.editedAt,
      deletedAt: dmMessages.deletedAt,
      createdAt: dmMessages.createdAt,
    })
    .from(dmMessages)
    .innerJoin(user, eq(dmMessages.authorId, user.id))
    .where(eq(dmMessages.conversationId, conversationId))
    .orderBy(asc(dmMessages.createdAt));
}

export async function findDirectConversation(userId: string, otherUserId: string) {
  const mine = await db
    .select({ conversationId: dmMembers.conversationId })
    .from(dmMembers)
    .where(eq(dmMembers.userId, userId));
  for (const row of mine) {
    const members = await db
      .select({ userId: dmMembers.userId })
      .from(dmMembers)
      .where(eq(dmMembers.conversationId, row.conversationId));
    const ids = members.map((member) => member.userId).sort();
    if (ids.length === 2 && ids.includes(userId) && ids.includes(otherUserId)) {
      return row.conversationId;
    }
  }
  return null;
}

export async function listProjectAttachments(projectId: string, issueId?: string) {
  const conditions = [eq(projectAttachments.projectId, projectId)];
  if (issueId) {
    conditions.push(eq(projectAttachments.issueId, issueId));
  }
  return db
    .select()
    .from(projectAttachments)
    .where(and(...conditions))
    .orderBy(desc(projectAttachments.createdAt));
}

export async function getProjectAttachmentById(id: string) {
  const [row] = await db.select().from(projectAttachments).where(eq(projectAttachments.id, id)).limit(1);
  return row ?? null;
}

export async function listProjectAnnouncements(projectId: string) {
  return db
    .select({
      id: projectAnnouncements.id,
      title: projectAnnouncements.title,
      body: projectAnnouncements.body,
      priority: projectAnnouncements.priority,
      pinned: projectAnnouncements.pinned,
      requiresAck: projectAnnouncements.requiresAck,
      expiresAt: projectAnnouncements.expiresAt,
      createdAt: projectAnnouncements.createdAt,
      authorName: user.name,
    })
    .from(projectAnnouncements)
    .leftJoin(user, eq(projectAnnouncements.authorId, user.id))
    .where(eq(projectAnnouncements.projectId, projectId))
    .orderBy(desc(projectAnnouncements.pinned), desc(projectAnnouncements.createdAt));
}

export async function listAnnouncementAcks(announcementId: string) {
  return db.select().from(announcementAcks).where(eq(announcementAcks.announcementId, announcementId));
}

export async function isWatchingProject(projectId: string, userId: string) {
  const [row] = await db
    .select()
    .from(projectWatchers)
    .where(and(eq(projectWatchers.projectId, projectId), eq(projectWatchers.userId, userId)))
    .limit(1);
  return Boolean(row);
}

export async function listProjectActivity(projectId: string) {
  return db
    .select({
      id: activityLogs.id,
      action: activityLogs.action,
      actorName: user.name,
      createdAt: activityLogs.createdAt,
      issueId: activityLogs.issueId,
      issueKey: issues.issueKey,
    })
    .from(activityLogs)
    .leftJoin(user, eq(activityLogs.actorId, user.id))
    .leftJoin(issues, eq(activityLogs.issueId, issues.id))
    .where(or(eq(issues.projectId, projectId), and(eq(activityLogs.entityType, "project"), eq(activityLogs.entityId, projectId))))
    .orderBy(desc(activityLogs.createdAt))
    .limit(100);
}

export async function listIssuesByKeys(keys: string[]) {
  if (keys.length === 0) {
    return [];
  }
  return db
    .select({
      id: issues.id,
      projectId: issues.projectId,
      issueKey: issues.issueKey,
      title: issues.title,
    })
    .from(issues)
    .where(inArray(issues.issueKey, keys));
}

export async function ensureDefaultChannel(projectId: string, ownerId: string) {
  const existing = await db
    .select({ id: projectChannels.id })
    .from(projectChannels)
    .where(eq(projectChannels.projectId, projectId))
    .limit(1);
  if (existing[0]) {
    return existing[0].id;
  }
  const [channel] = await db
    .insert(projectChannels)
    .values({
      projectId,
      name: "General",
      description: "Project-wide discussion",
      ownerId,
      visibility: "PUBLIC",
    })
    .returning({ id: projectChannels.id });
  await db.insert(channelMembers).values({ channelId: channel.id, userId: ownerId });
  return channel.id;
}

export async function markConversationRead(conversationId: string, userId: string) {
  await db
    .update(dmMembers)
    .set({ lastReadAt: new Date() })
    .where(and(eq(dmMembers.conversationId, conversationId), eq(dmMembers.userId, userId)));
}

export async function listProjectMemberUsers(projectId: string) {
  return db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
    })
    .from(projectMembers)
    .innerJoin(user, eq(projectMembers.userId, user.id))
    .where(eq(projectMembers.projectId, projectId));
}

export async function canAccessChannel(channelId: string, userId: string, isAdmin: boolean) {
  const channel = await getProjectChannelById(channelId);
  if (!channel) {
    return null;
  }
  if (channel.visibility === "PUBLIC" || isAdmin || (await isChannelMember(channelId, userId))) {
    return channel;
  }
  return null;
}

export async function resolveIssueLinksForViewer(
  keys: string[],
  viewerId: string,
  canViewAll: boolean,
) {
  const rows = await listIssuesByKeys(keys);
  if (rows.length === 0) {
    return [];
  }
  const projectIds = [...new Set(rows.map((row) => row.projectId))];
  const memberships = canViewAll
    ? projectIds.map((projectId) => ({ projectId }))
    : await db
        .select({ projectId: projectMembers.projectId })
        .from(projectMembers)
        .where(and(eq(projectMembers.userId, viewerId), inArray(projectMembers.projectId, projectIds)));
  const visibleProjects = new Set(memberships.map((row) => row.projectId));
  return rows.map((row) => ({
    issueKey: row.issueKey,
    issueId: row.id,
    projectId: row.projectId,
    visible: visibleProjects.has(row.projectId),
  }));
}

export async function listMessageableUsers(userId: string, includeAll: boolean) {
  if (includeAll) {
    return db
      .select({ id: user.id, name: user.name, email: user.email })
      .from(user)
      .where(and(eq(user.status, "ACTIVE"), ne(user.id, userId)))
      .orderBy(asc(user.name));
  }
  const myProjects = await db
    .select({ projectId: projectMembers.projectId })
    .from(projectMembers)
    .where(eq(projectMembers.userId, userId));
  const projectIds = myProjects.map((row) => row.projectId);
  if (projectIds.length === 0) {
    return [];
  }
  const rows = await db
    .select({ id: user.id, name: user.name, email: user.email })
    .from(projectMembers)
    .innerJoin(user, eq(projectMembers.userId, user.id))
    .where(and(inArray(projectMembers.projectId, projectIds), ne(user.id, userId), eq(user.status, "ACTIVE")))
    .orderBy(asc(user.name));
  const seen = new Set<string>();
  return rows.filter((row) => {
    if (seen.has(row.id)) {
      return false;
    }
    seen.add(row.id);
    return true;
  });
}

export async function countUnreadMessages(conversationId: string, userId: string, lastReadAt: Date | null) {
  const conditions = [
    eq(dmMessages.conversationId, conversationId),
    ne(dmMessages.authorId, userId),
  ];
  if (lastReadAt) {
    conditions.push(gt(dmMessages.createdAt, lastReadAt));
  }
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(dmMessages)
    .where(and(...conditions));
  return row?.count ?? 0;
}
