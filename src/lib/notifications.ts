import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { emailOutbox, notificationPreferences, notifications, user } from "@/db/schema";
import { issueEmailBody, sendEmail } from "@/lib/email";
import { notificationHref } from "@/lib/notification-links";

export {
  extractMentionTokens,
  notificationCategory,
  notificationDedupeKey,
  notificationHref,
} from "@/lib/notification-links";

export type NotificationInput = {
  userId: string;
  type: string;
  title: string;
  message: string;
  entityType?: string | null;
  entityId?: string | null;
  projectId?: string | null;
  dedupeKey: string;
};

async function preferenceFlags(userId: string, type: string) {
  const { notificationCategory } = await import("@/lib/notification-links");
  const category = notificationCategory(type);
  const [row] = await db
    .select({
      inApp: notificationPreferences.inApp,
      email: notificationPreferences.email,
    })
    .from(notificationPreferences)
    .where(
      and(eq(notificationPreferences.userId, userId), eq(notificationPreferences.category, category)),
    )
    .limit(1);
  return {
    inApp: row?.inApp ?? true,
    email: row?.email ?? true,
  };
}

async function deliverEmail(input: NotificationInput) {
  const [account] = await db
    .select({
      email: user.email,
      status: user.status,
    })
    .from(user)
    .where(eq(user.id, input.userId))
    .limit(1);
  if (!account || account.status !== "ACTIVE") {
    return;
  }

  const href = notificationHref({
    type: input.type,
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    projectId: input.projectId,
  });
  const body = issueEmailBody({ message: input.message, href });
  const delivery = await sendEmail({
    to: account.email,
    subject: input.title,
    text: body,
  });

  await db
    .insert(emailOutbox)
    .values({
      userId: input.userId,
      toEmail: account.email,
      subject: input.title,
      body,
      type: input.type,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      dedupeKey: input.dedupeKey,
      status: delivery.status,
      error: delivery.error,
      sentAt: delivery.status === "SENT" ? new Date() : null,
    })
    .onConflictDoNothing();
}

export async function writeNotification(input: NotificationInput) {
  const flags = await preferenceFlags(input.userId, input.type);
  if (flags.inApp) {
    await db
      .insert(notifications)
      .values({
        userId: input.userId,
        type: input.type,
        title: input.title,
        message: input.message,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        dedupeKey: input.dedupeKey,
      })
      .onConflictDoNothing();
  }
  if (flags.email) {
    await deliverEmail(input);
  }
}

export async function writeNotifications(inputs: NotificationInput[]) {
  const unique = new Map<string, NotificationInput>();
  for (const input of inputs) {
    unique.set(`${input.userId}:${input.dedupeKey}`, input);
  }
  for (const input of unique.values()) {
    await writeNotification(input);
  }
}
