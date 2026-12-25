import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { emailOutbox, notificationPreferences, notifications, user } from "@/db/schema";
import { sendEmail } from "@/lib/email";
import { notificationEmail } from "@/lib/email-templates";
import { env } from "@/lib/env";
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
      name: user.name,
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
  const content = notificationEmail({
    type: input.type,
    title: input.title,
    message: input.message,
    recipientName: account.name,
    href,
    baseUrl: env.NEXT_PUBLIC_APP_URL,
  });
  const delivery = await sendEmail({ to: account.email, ...content });

  await db
    .insert(emailOutbox)
    .values({
      userId: input.userId,
      toEmail: account.email,
      subject: content.subject,
      body: content.text,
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
