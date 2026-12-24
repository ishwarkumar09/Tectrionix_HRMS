"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { requirePermission } from "@/lib/permissions";
import {
  acceptInvite,
  createOrResendInvite,
  resendInvite,
  revokeInvite,
} from "@/services/invites";

function revalidateInvites() {
  revalidatePath("/members");
  revalidatePath("/teams");
}

export async function inviteMemberAction(
  formData: FormData,
): Promise<ActionResult<{ inviteUrl: string; emailStatus: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const firstName = String(formData.get("firstName") ?? "").trim();
    const lastName = String(formData.get("lastName") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    if (!firstName || !lastName || !email) {
      return fail("First name, last name, and work email are required.");
    }

    const created = await createOrResendInvite({
      actorId: actor.id,
      firstName,
      lastName,
      email,
    });
    revalidateInvites();
    return ok({ inviteUrl: created.inviteUrl, emailStatus: created.emailStatus });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to send the invite.");
  }
}

export async function resendInviteAction(
  inviteId: string,
): Promise<ActionResult<{ inviteUrl: string; emailStatus: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const created = await resendInvite({ actorId: actor.id, inviteId });
    revalidateInvites();
    return ok({ inviteUrl: created.inviteUrl, emailStatus: created.emailStatus });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to resend the invite.");
  }
}

export async function revokeInviteAction(inviteId: string): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    await revokeInvite({ actorId: actor.id, inviteId });
    revalidateInvites();
    return ok({ id: inviteId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to revoke the invite.");
  }
}

export async function acceptInviteAction(
  formData: FormData,
): Promise<ActionResult<{ email: string }>> {
  try {
    const token = String(formData.get("token") ?? "");
    const password = String(formData.get("password") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");
    if (!token) {
      return fail("This invite is not valid.");
    }
    if (password !== confirmPassword) {
      return fail("Passwords do not match.");
    }
    const accepted = await acceptInvite({ token, password });
    return ok({ email: accepted.email });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to accept the invite.");
  }
}
