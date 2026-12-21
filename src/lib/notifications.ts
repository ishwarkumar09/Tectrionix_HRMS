import { db } from "@/db";
import { notifications } from "@/db/schema";

export async function writeNotification(input: {
  userId: string;
  type: string;
  title: string;
  message: string;
  entityType?: string | null;
  entityId?: string | null;
}) {
  await db
    .insert(notifications)
    .values({
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
    })
    .onConflictDoNothing();
}
