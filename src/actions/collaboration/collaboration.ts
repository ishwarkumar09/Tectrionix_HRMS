"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  announcementAcks,
  channelMembers,
  channelMessages,
  commentMentions,
  commentReactions,
  dmConversations,
  dmMembers,
  dmMessages,
  issueComments,
  projectAnnouncements,
  projectAttachments,
  projectChannels,
  projectWatchers,
} from "@/db/schema";
import {
  findDirectConversation,
  getConversationMembership,
  getIssueCommentById,
  getProjectChannelById,
  isChannelMember,
  listIssueWatcherIds,
  listProjectMemberUsers,
} from "@/db/queries/collaboration";
import { getIssueById, getProjectMembership, writeActivityLog } from "@/db/queries/projects";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { resolveMentionedUsers } from "@/lib/collaboration";
import { saveProjectFile } from "@/lib/document-storage";
import { notificationDedupeKey } from "@/lib/notification-links";
import { writeNotifications } from "@/lib/notifications";
import { requireAuth } from "@/lib/permissions";
import {
  canManageProject,
  canViewProject,
  isProjectAdmin,
} from "@/lib/project-access";
import {
  channelMessageSchema,
  commentReactionSchema,
  dmConversationSchema,
  dmMessageSchema,
  editIssueCommentSchema,
  projectAnnouncementSchema,
  projectChannelSchema,
} from "@/lib/validators/projects";

function revalidateProject(projectId: string) {
  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/chat`);
  revalidatePath(`/projects/${projectId}/documents`);
  revalidatePath(`/projects/${projectId}/activity`);
  revalidatePath("/messages");
}

async function requireProjectMember(projectId: string, userId: string) {
  const user = await requireAuth();
  const membership = await getProjectMembership(projectId, userId);
  if (!canViewProject(user, membership?.role ?? null)) {
    throw new Error("Project access required.");
  }
  return { user, membership };
}

export async function editIssueCommentAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAuth();
    const parsed = editIssueCommentSchema.safeParse({
      commentId: formData.get("commentId"),
      body: formData.get("body"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid comment.");
    }
    const comment = await getIssueCommentById(parsed.data.commentId);
    if (!comment || comment.deletedAt) {
      return fail("Comment not found.");
    }
    const issue = await getIssueById(comment.issueId);
    if (!issue) {
      return fail("Issue not found.");
    }
    const membership = await getProjectMembership(issue.projectId, actor.id);
    if (comment.authorId !== actor.id && !canManageProject(actor, membership?.role ?? null) && !isProjectAdmin(actor)) {
      return fail("You can only edit your own comments.");
    }
    await db
      .update(issueComments)
      .set({ body: parsed.data.body, editedAt: new Date() })
      .where(eq(issueComments.id, comment.id));
    revalidateProject(issue.projectId);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to edit the comment.");
  }
}

export async function deleteIssueCommentAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAuth();
    const commentId = String(formData.get("commentId") ?? "");
    const comment = await getIssueCommentById(commentId);
    if (!comment) {
      return fail("Comment not found.");
    }
    const issue = await getIssueById(comment.issueId);
    if (!issue) {
      return fail("Issue not found.");
    }
    const membership = await getProjectMembership(issue.projectId, actor.id);
    if (comment.authorId !== actor.id && !canManageProject(actor, membership?.role ?? null) && !isProjectAdmin(actor)) {
      return fail("You can only delete your own comments.");
    }
    await db
      .update(issueComments)
      .set({ deletedAt: new Date(), body: "This comment was deleted." })
      .where(eq(issueComments.id, comment.id));
    await writeAuditLog({
      actorId: actor.id,
      action: "issue.comment_deleted",
      entityType: "issue_comment",
      entityId: comment.id,
    });
    revalidateProject(issue.projectId);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to delete the comment.");
  }
}

export async function toggleCommentReactionAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAuth();
    const parsed = commentReactionSchema.safeParse({
      commentId: formData.get("commentId"),
      emoji: formData.get("emoji"),
    });
    if (!parsed.success) {
      return fail("Invalid reaction.");
    }
    const comment = await getIssueCommentById(parsed.data.commentId);
    if (!comment) {
      return fail("Comment not found.");
    }
    const issue = await getIssueById(comment.issueId);
    if (!issue) {
      return fail("Issue not found.");
    }
    await requireProjectMember(issue.projectId, actor.id);
    const [existing] = await db
      .select()
      .from(commentReactions)
      .where(
        and(
          eq(commentReactions.commentId, comment.id),
          eq(commentReactions.userId, actor.id),
          eq(commentReactions.emoji, parsed.data.emoji),
        ),
      )
      .limit(1);
    if (existing) {
      await db
        .delete(commentReactions)
        .where(
          and(
            eq(commentReactions.commentId, comment.id),
            eq(commentReactions.userId, actor.id),
            eq(commentReactions.emoji, parsed.data.emoji),
          ),
        );
    } else {
      await db.insert(commentReactions).values({
        commentId: comment.id,
        userId: actor.id,
        emoji: parsed.data.emoji,
      });
    }
    revalidateProject(issue.projectId);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update the reaction.");
  }
}

export async function recordCommentCollaboration(input: {
  commentId: string;
  issueId: string;
  projectId: string;
  issueKey: string;
  actorId: string;
  actorName: string;
  body: string;
  skipUserIds?: string[];
}) {
  const members = await listProjectMemberUsers(input.projectId);
  const mentioned = resolveMentionedUsers(input.body, members, input.actorId);
  if (mentioned.length > 0) {
    await db.insert(commentMentions).values(
      mentioned.map((user) => ({ commentId: input.commentId, userId: user.id })),
    );
  }
  const skip = new Set([input.actorId, ...(input.skipUserIds ?? [])]);
  const watchers = await listIssueWatcherIds(input.issueId);
  await writeNotifications(
    watchers
      .filter((watcher) => !skip.has(watcher.userId))
      .map((watcher) => ({
        userId: watcher.userId,
        type: "issue.commented",
        title: "Watched issue updated",
        message: `${input.actorName} commented on ${input.issueKey}.`,
        entityType: "issue",
        entityId: input.issueId,
        dedupeKey: notificationDedupeKey("issue.watched_comment", input.commentId, watcher.userId),
      })),
  );
}

export async function createProjectChannelAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = projectChannelSchema.safeParse({
      projectId: formData.get("projectId"),
      name: formData.get("name"),
      description: formData.get("description") ?? "",
      visibility: formData.get("visibility") ?? "PUBLIC",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid channel.");
    }
    const membership = await getProjectMembership(parsed.data.projectId, actor.id);
    if (!canManageProject(actor, membership?.role ?? null) && !isProjectAdmin(actor)) {
      return fail("You cannot create channels in this project.");
    }
    const [channel] = await db
      .insert(projectChannels)
      .values({
        projectId: parsed.data.projectId,
        name: parsed.data.name,
        description: parsed.data.description,
        ownerId: actor.id,
        visibility: parsed.data.visibility,
      })
      .returning({ id: projectChannels.id });
    await db.insert(channelMembers).values({ channelId: channel.id, userId: actor.id });
    revalidateProject(parsed.data.projectId);
    return ok({ id: channel.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create the channel.");
  }
}

export async function postChannelMessageAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = channelMessageSchema.safeParse({
      channelId: formData.get("channelId"),
      body: formData.get("body"),
      parentId: formData.get("parentId") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid message.");
    }
    const channel = await getProjectChannelById(parsed.data.channelId);
    if (!channel) {
      return fail("Channel not found.");
    }
    await requireProjectMember(channel.projectId, actor.id);
    if (channel.visibility === "PRIVATE" && !(await isChannelMember(channel.id, actor.id)) && !isProjectAdmin(actor)) {
      return fail("You are not a member of this channel.");
    }
    const [created] = await db
      .insert(channelMessages)
      .values({
        channelId: channel.id,
        authorId: actor.id,
        parentId: parsed.data.parentId ?? null,
        body: parsed.data.body,
      })
      .returning({ id: channelMessages.id });
    revalidateProject(channel.projectId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to post the message.");
  }
}

export async function startDirectConversationAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = dmConversationSchema.safeParse({ userId: formData.get("userId") });
    if (!parsed.success) {
      return fail("Select a person to message.");
    }
    if (parsed.data.userId === actor.id) {
      return fail("You cannot start a conversation with yourself.");
    }
    const existing = await findDirectConversation(actor.id, parsed.data.userId);
    if (existing) {
      return ok({ id: existing });
    }
    const [conversation] = await db.insert(dmConversations).values({}).returning({ id: dmConversations.id });
    await db.insert(dmMembers).values([
      { conversationId: conversation.id, userId: actor.id },
      { conversationId: conversation.id, userId: parsed.data.userId },
    ]);
    revalidatePath("/messages");
    return ok({ id: conversation.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to start the conversation.");
  }
}

export async function postDirectMessageAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = dmMessageSchema.safeParse({
      conversationId: formData.get("conversationId"),
      body: formData.get("body"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid message.");
    }
    const membership = await getConversationMembership(parsed.data.conversationId, actor.id);
    if (!membership) {
      return fail("You cannot read or write this conversation.");
    }
    const [created] = await db
      .insert(dmMessages)
      .values({
        conversationId: parsed.data.conversationId,
        authorId: actor.id,
        body: parsed.data.body,
      })
      .returning({ id: dmMessages.id });
    await db
      .update(dmMembers)
      .set({ lastReadAt: new Date() })
      .where(and(eq(dmMembers.conversationId, parsed.data.conversationId), eq(dmMembers.userId, actor.id)));
    revalidatePath("/messages");
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to send the message.");
  }
}

export async function uploadProjectAttachmentAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const projectId = String(formData.get("projectId") ?? "");
    const issueId = String(formData.get("issueId") ?? "") || null;
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return fail("Choose a file to upload.");
    }
    if (file.size > 10 * 1024 * 1024) {
      return fail("Files must be 10 MB or smaller.");
    }
    await requireProjectMember(projectId, actor.id);
    const bytes = Buffer.from(await file.arrayBuffer());
    const storageKey = await saveProjectFile({
      ownerId: projectId,
      fileName: file.name,
      bytes,
    });
    const [created] = await db
      .insert(projectAttachments)
      .values({
        projectId,
        issueId,
        uploadedBy: actor.id,
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        byteSize: file.size,
        storageKey,
        description: String(formData.get("description") ?? "") || null,
      })
      .returning({ id: projectAttachments.id });
    await writeActivityLog({
      issueId,
      actorId: actor.id,
      entityType: issueId ? "issue" : "project",
      entityId: issueId ?? projectId,
      action: "file.attached",
      meta: { fileName: file.name },
    });
    revalidateProject(projectId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to upload the file.");
  }
}

export async function createProjectAnnouncementAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = projectAnnouncementSchema.safeParse({
      projectId: formData.get("projectId"),
      title: formData.get("title"),
      body: formData.get("body"),
      priority: formData.get("priority") ?? "MEDIUM",
      pinned: formData.get("pinned") ?? "",
      requiresAck: formData.get("requiresAck") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid announcement.");
    }
    const membership = await getProjectMembership(parsed.data.projectId, actor.id);
    if (!canManageProject(actor, membership?.role ?? null) && !isProjectAdmin(actor)) {
      return fail("You cannot publish project announcements.");
    }
    const [created] = await db
      .insert(projectAnnouncements)
      .values({
        projectId: parsed.data.projectId,
        authorId: actor.id,
        title: parsed.data.title,
        body: parsed.data.body,
        priority: parsed.data.priority,
        pinned: parsed.data.pinned === "on" || parsed.data.pinned === "true",
        requiresAck: parsed.data.requiresAck === "on" || parsed.data.requiresAck === "true",
      })
      .returning({ id: projectAnnouncements.id });
    const members = await listProjectMemberUsers(parsed.data.projectId);
    await writeNotifications(
      members
        .filter((member) => member.id !== actor.id)
        .map((member) => ({
          userId: member.id,
          type: "project.announcement",
          title: parsed.data.title,
          message: parsed.data.body.slice(0, 180),
          entityType: "project",
          entityId: parsed.data.projectId,
          dedupeKey: notificationDedupeKey("project.announcement", created.id, member.id),
        })),
    );
    revalidateProject(parsed.data.projectId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to publish the announcement.");
  }
}

export async function acknowledgeAnnouncementAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAuth();
    const announcementId = String(formData.get("announcementId") ?? "");
    const projectId = String(formData.get("projectId") ?? "");
    await requireProjectMember(projectId, actor.id);
    await db
      .insert(announcementAcks)
      .values({ announcementId, userId: actor.id })
      .onConflictDoNothing();
    revalidateProject(projectId);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to acknowledge the announcement.");
  }
}

export async function toggleProjectWatchAction(formData: FormData): Promise<ActionResult<{ watching: boolean }>> {
  try {
    const actor = await requireAuth();
    const projectId = String(formData.get("projectId") ?? "");
    await requireProjectMember(projectId, actor.id);
    const [existing] = await db
      .select()
      .from(projectWatchers)
      .where(and(eq(projectWatchers.projectId, projectId), eq(projectWatchers.userId, actor.id)))
      .limit(1);
    if (existing) {
      await db
        .delete(projectWatchers)
        .where(and(eq(projectWatchers.projectId, projectId), eq(projectWatchers.userId, actor.id)));
      revalidateProject(projectId);
      return ok({ watching: false });
    }
    await db.insert(projectWatchers).values({ projectId, userId: actor.id });
    revalidateProject(projectId);
    return ok({ watching: true });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update project watch.");
  }
}

export async function addChannelMemberAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAuth();
    const channelId = String(formData.get("channelId") ?? "");
    const userId = String(formData.get("userId") ?? "");
    const channel = await getProjectChannelById(channelId);
    if (!channel) {
      return fail("Channel not found.");
    }
    const membership = await getProjectMembership(channel.projectId, actor.id);
    if (!canManageProject(actor, membership?.role ?? null) && !isProjectAdmin(actor)) {
      return fail("You cannot manage channel members.");
    }
    const targetMembership = await getProjectMembership(channel.projectId, userId);
    if (!targetMembership && !isProjectAdmin(actor)) {
      return fail("Channel members must belong to the project.");
    }
    await db.insert(channelMembers).values({ channelId, userId }).onConflictDoNothing();
    revalidateProject(channel.projectId);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to add the channel member.");
  }
}

export async function markConversationReadAction(conversationId: string): Promise<ActionResult> {
  try {
    const actor = await requireAuth();
    const membership = await getConversationMembership(conversationId, actor.id);
    if (!membership) {
      return fail("You cannot read this conversation.");
    }
    await db
      .update(dmMembers)
      .set({ lastReadAt: new Date() })
      .where(and(eq(dmMembers.conversationId, conversationId), eq(dmMembers.userId, actor.id)));
    revalidatePath("/messages");
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update read status.");
  }
}

