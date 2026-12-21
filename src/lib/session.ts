import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { permissions, roleDefinitions, rolePermissions, user, userRoles } from "@/db/schema";
import { auth } from "@/lib/auth";
import type { PermissionKey, SystemRole } from "@/lib/permission-catalog";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  status: string;
  roles: SystemRole[];
  permissions: PermissionKey[];
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    return null;
  }

  const [account] = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.image,
      status: user.status,
    })
    .from(user)
    .where(eq(user.id, session.user.id))
    .limit(1);

  if (!account || account.status !== "ACTIVE") {
    return null;
  }

  const assignedRoles = await db
    .select({
      roleKey: roleDefinitions.key,
      permissionKey: permissions.key,
    })
    .from(userRoles)
    .innerJoin(roleDefinitions, eq(userRoles.roleId, roleDefinitions.id))
    .leftJoin(rolePermissions, eq(rolePermissions.roleId, roleDefinitions.id))
    .leftJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
    .where(eq(userRoles.userId, account.id));

  const roles = [
    ...new Set(assignedRoles.map((row) => row.roleKey)),
  ] as SystemRole[];
  const permissionKeys = [
    ...new Set(
      assignedRoles
        .map((row) => row.permissionKey)
        .filter((key): key is string => Boolean(key)),
    ),
  ] as PermissionKey[];

  return {
    ...account,
    roles,
    permissions: permissionKeys,
  };
}
