import { db } from "@/db";
import { notifications } from "@/db/schema";

export {
  extractMentionTokens,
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

export async function writeNotification(input: NotificationInput) {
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
