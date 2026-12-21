import { redirect } from "next/navigation";
import { hasAnyPermission } from "@/lib/permission-check";
import type { PermissionKey } from "@/lib/permission-catalog";
import { getCurrentUser } from "@/lib/session";

export async function requirePageAccess(anyOf?: PermissionKey[]) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (anyOf && anyOf.length > 0 && !hasAnyPermission(user, anyOf)) {
    return { user, allowed: false as const };
  }

  return { user, allowed: true as const };
}
