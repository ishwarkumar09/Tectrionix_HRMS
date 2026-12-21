import { db } from "@/db";
import { roleDefinitions } from "@/db/schema";
import type { SystemRole } from "@/lib/permission-catalog";

const PRIVILEGED_ROLES: SystemRole[] = ["SUPER_ADMIN", "ADMIN"];

export async function listAssignableRoles(canAssignPrivileged: boolean) {
  const rows = await db.select().from(roleDefinitions);
  return rows
    .filter((role) =>
      canAssignPrivileged
        ? true
        : !PRIVILEGED_ROLES.includes(role.key as SystemRole),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
}
