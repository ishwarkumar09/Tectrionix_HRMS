import { getCurrentUser } from "@/lib/session";
import type { PermissionKey } from "@/lib/permission-catalog";
import {
  hasAnyPermission,
  hasPermission,
} from "@/lib/permission-check";

export { hasAnyPermission, hasPermission };

export class AuthorizationError extends Error {
  constructor(message = "You do not have permission to perform this action.") {
    super(message);
    this.name = "AuthorizationError";
  }
}

export class AuthenticationError extends Error {
  constructor(message = "You must be signed in to continue.") {
    super(message);
    this.name = "AuthenticationError";
  }
}

export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthenticationError();
  }
  return user;
}

export async function requirePermission(permission: PermissionKey) {
  const user = await requireAuth();
  if (!hasPermission(user, permission)) {
    throw new AuthorizationError();
  }
  return user;
}

export async function requireAnyPermission(required: PermissionKey[]) {
  const user = await requireAuth();
  if (!hasAnyPermission(user, required)) {
    throw new AuthorizationError();
  }
  return user;
}
