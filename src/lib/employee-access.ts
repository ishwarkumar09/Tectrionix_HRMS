import { hasAnyPermission, hasPermission } from "@/lib/permission-check";
import { collectTeamIds, type ManagerLink } from "@/lib/manager-hierarchy";

type AccessUser = {
  permissions: readonly string[];
};

export function canManageEmployees(user: AccessUser) {
  return hasPermission(user, "employees.manage");
}

export function canReadAllEmployees(user: AccessUser) {
  return hasAnyPermission(user, ["employees.read_all", "employees.manage"]);
}

export function canReadTeamEmployees(user: AccessUser) {
  return hasPermission(user, "employees.read_team");
}

export function canOpenEmployeeDirectory(user: AccessUser) {
  return hasAnyPermission(user, [
    "employees.read_all",
    "employees.read_team",
    "employees.manage",
  ]);
}

export function visibleEmployeeIds(
  user: AccessUser,
  viewerEmployeeId: string | null,
  links: readonly ManagerLink[],
) {
  if (canReadAllEmployees(user)) {
    return null;
  }

  if (canReadTeamEmployees(user) && viewerEmployeeId) {
    return collectTeamIds(viewerEmployeeId, links);
  }

  if (viewerEmployeeId && hasPermission(user, "employees.read_self")) {
    return new Set([viewerEmployeeId]);
  }

  return new Set<string>();
}

export function canViewEmployee(
  user: AccessUser,
  employeeId: string,
  viewerEmployeeId: string | null,
  links: readonly ManagerLink[],
) {
  const visible = visibleEmployeeIds(user, viewerEmployeeId, links);
  return visible === null || visible.has(employeeId);
}
