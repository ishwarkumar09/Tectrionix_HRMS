"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { passwordLengthError } from "@/lib/password-policy";
import { consumeRateLimit } from "@/lib/rate-limit";
import { getCurrentUser } from "@/lib/session";

export async function changePasswordAction(
  formData: FormData,
): Promise<ActionResult<{ changed: true }>> {
  try {
    const actor = await getCurrentUser();
    if (!actor) {
      return fail("You must be signed in to continue.");
    }

    const limited = consumeRateLimit(`change-password:${actor.id}`, 8, 15 * 60_000);
    if (!limited.allowed) {
      return fail("Too many password attempts. Wait a moment and try again.");
    }

    const currentPassword = String(formData.get("currentPassword") ?? "");
    const newPassword = String(formData.get("newPassword") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");

    if (!currentPassword || !newPassword || !confirmPassword) {
      return fail("Current password, new password, and confirmation are required.");
    }
    if (newPassword !== confirmPassword) {
      return fail("New password and confirmation do not match.");
    }
    const lengthError = passwordLengthError(newPassword);
    if (lengthError) {
      return fail(lengthError);
    }
    if (newPassword === currentPassword) {
      return fail("Choose a new password that is different from the current password.");
    }

    await auth.api.changePassword({
      body: {
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      },
      headers: await headers(),
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "user.password_changed",
      entityType: "user",
      entityId: actor.id,
    });

    return ok({ changed: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to change password.";
    if (/invalid password|incorrect|credential/i.test(message)) {
      return fail("Current password is incorrect.");
    }
    return fail(message);
  }
}
