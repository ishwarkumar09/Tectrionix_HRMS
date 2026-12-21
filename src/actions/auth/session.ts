"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { requirePermission } from "@/lib/permissions";
import { writeAuditLog } from "@/lib/audit";

export async function signOutAction(): Promise<void> {
  await auth.api.signOut({
    headers: await headers(),
  });
  redirect("/login");
}

export async function pingSettingsPermissionAction(): Promise<ActionResult<{ allowed: true }>> {
  try {
    const user = await requirePermission("settings.manage");
    await writeAuditLog({
      actorId: user.id,
      action: "settings.permission_check",
      entityType: "settings",
    });
    return ok({ allowed: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to verify permission.";
    return fail(message);
  }
}
