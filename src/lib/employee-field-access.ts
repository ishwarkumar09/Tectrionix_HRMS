import { hasPermission } from "@/lib/permission-check";

type AccessUser = {
  permissions: readonly string[];
};

export function canViewSensitiveEmployeeFields(
  user: AccessUser,
  employeeId: string,
  viewerEmployeeId: string | null,
) {
  if (viewerEmployeeId === employeeId) {
    return hasPermission(user, "employees.read_self");
  }
  return hasPermission(user, "employees.view_sensitive");
}

export function canViewFinancialEmployeeFields(
  user: AccessUser,
  employeeId: string,
  viewerEmployeeId: string | null,
) {
  if (hasPermission(user, "employees.view_financial")) {
    return true;
  }
  return (
    viewerEmployeeId === employeeId && hasPermission(user, "employees.read_self")
  );
}

export function canManageEmployeeDocuments(user: AccessUser) {
  return hasPermission(user, "documents.manage");
}

export function canReadEmployeeDocuments(
  user: AccessUser,
  employeeId: string,
  viewerEmployeeId: string | null,
  canViewEmployeeRecord: boolean,
) {
  if (hasPermission(user, "documents.manage")) {
    return canViewEmployeeRecord;
  }
  return (
    viewerEmployeeId === employeeId &&
    hasPermission(user, "documents.read_self")
  );
}

export function maskAccountNumber(value: string | null | undefined) {
  if (!value) {
    return null;
  }
  const trimmed = value.replace(/\s+/g, "");
  if (trimmed.length <= 4) {
    return "****";
  }
  return `${"*".repeat(Math.max(4, trimmed.length - 4))}${trimmed.slice(-4)}`;
}

export function maskPan(value: string | null | undefined) {
  if (!value) {
    return null;
  }
  if (value.length < 4) {
    return "****";
  }
  return `${value.slice(0, 2)}******${value.slice(-2)}`;
}
