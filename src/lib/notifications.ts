import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { notificationPreferences, notifications } from "@/db/schema";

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
  dedupeKey: string;
};

async function inAppEnabled(userId: string, type: string) {
  const { notificationCategory } = await import("@/lib/notification-links");
  const category = notificationCategory(type);
  const [row] = await db
    .select({ inApp: notificationPreferences.inApp })
    .from(notificationPreferences)
    .where(
      and(eq(notificationPreferences.userId, userId), eq(notificationPreferences.category, category)),
    )
    .limit(1);
  return row?.inApp ?? true;
}

export async function writeNotification(input: NotificationInput) {
  if (!(await inAppEnabled(input.userId, input.type))) {
    return;
  }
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

export async function writeNotifications(inputs: NotificationInput[]) {
  const unique = new Map<string, NotificationInput>();
  for (const input of inputs) {
    unique.set(`${input.userId}:${input.dedupeKey}`, input);
  }
  for (const input of unique.values()) {
    await writeNotification(input);
  }
}
