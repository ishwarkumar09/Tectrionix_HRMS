"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { notificationPreferences, notifications } from "@/db/schema";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { requireAuth } from "@/lib/permissions";

export async function markNotificationReadAction(
  notificationId: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await requireAuth();
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notifications.id, notificationId),
          eq(notifications.userId, user.id),
        ),
      );
    revalidatePath("/notifications");
    revalidatePath("/");
    return ok({ id: notificationId });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to update the notification.",
    );
  }
}

export async function markAllNotificationsReadAction(): Promise<
  ActionResult<{ updated: boolean }>
> {
  try {
    const user = await requireAuth();
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
    revalidatePath("/notifications");
    revalidatePath("/");
    return ok({ updated: true });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to update notifications.",
    );
  }
}

export async function updateEmailPreferenceAction(
  enabled: boolean,
): Promise<ActionResult<{ email: boolean }>> {
  try {
    const user = await requireAuth();
    await db
      .insert(notificationPreferences)
      .values({
        userId: user.id,
        category: "work",
        inApp: true,
        email: enabled,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [notificationPreferences.userId, notificationPreferences.category],
        set: { email: enabled, updatedAt: new Date() },
      });
    revalidatePath("/notifications");
    return ok({ email: enabled });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to update email notifications.",
    );
  }
}
