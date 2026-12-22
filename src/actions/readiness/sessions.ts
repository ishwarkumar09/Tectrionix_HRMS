"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { db } from "@/db";
import { session } from "@/db/schema";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { auth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { hasPermission } from "@/lib/permission-check";
import { requireAuth } from "@/lib/permissions";
import { safeErrorMessage } from "@/lib/safe-log";

export async function revokeSessionAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAuth();
    const sessionId = String(formData.get("sessionId") ?? "");
    if (!sessionId) {
      return fail("Choose a session to revoke.");
    }
    const [row] = await db.select().from(session).where(eq(session.id, sessionId)).limit(1);
    if (!row) {
      return fail("Session not found.");
    }
    const canManageOthers = hasPermission(actor, "users.update") || hasPermission(actor, "settings.manage");
    if (row.userId !== actor.id && !canManageOthers) {
      return fail("You cannot revoke this session.");
    }
    const current = await auth.api.getSession({ headers: await headers() });
    if (current?.session.id === sessionId) {
      return fail("Sign out to end the current session.");
    }
    await db.delete(session).where(and(eq(session.id, sessionId)));
    await writeAuditLog({
      actorId: actor.id,
      action: "session.revoked",
      entityType: "session",
      entityId: sessionId,
      afterData: { userId: row.userId },
    });
    revalidatePath("/account/sessions");
    revalidatePath("/settings/sessions");
    return ok(undefined);
  } catch (error) {
    return fail(safeErrorMessage(error) || "Unable to revoke session.");
  }
}
