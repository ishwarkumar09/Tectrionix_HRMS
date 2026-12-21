import type { PermissionKey } from "@/lib/permission-catalog";

type PermissionHolder = {
  permissions: readonly string[];
};

export function hasPermission(
  user: PermissionHolder | null,
  permission: PermissionKey,
) {
  return Boolean(user?.permissions.includes(permission));
}

export function hasAnyPermission(
  user: PermissionHolder | null,
  required: PermissionKey[],
) {
  return required.some((permission) => hasPermission(user, permission));
}
