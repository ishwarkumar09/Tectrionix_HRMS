import { hasAnyPermission, hasPermission } from "@/lib/permission-check";
import { canViewEmployee } from "@/lib/employee-access";
import { collectTeamIds, type ManagerLink } from "@/lib/manager-hierarchy";

type AccessUser = {
  id: string;
  permissions: readonly string[];
  roles: readonly string[];
};

export function canReadAllLeave(user: AccessUser) {
  return hasAnyPermission(user, ["leave.read_all", "leave.manage_policy"]);
}

export function visibleLeaveEmployeeIds(
  user: AccessUser,
  viewerEmployeeId: string | null,
  links: readonly ManagerLink[],
) {
  if (canReadAllLeave(user)) {
    return null;
  }
  if (hasPermission(user, "leave.read_team") && viewerEmployeeId) {
    return collectTeamIds(viewerEmployeeId, links);
  }
  if (viewerEmployeeId && hasPermission(user, "leave.read_self")) {
    return new Set([viewerEmployeeId]);
  }
  return new Set<string>();
}

export function canViewLeaveReason(
  user: AccessUser,
  employeeId: string,
  viewerEmployeeId: string | null,
  links: readonly ManagerLink[],
) {
  if (viewerEmployeeId === employeeId) {
    return true;
  }
  if (canReadAllLeave(user) || hasPermission(user, "leave.approve")) {
    return canViewEmployee(user, employeeId, viewerEmployeeId, links) || canReadAllLeave(user);
  }
  return false;
}

export function canReviewLeaveRequest(
  user: AccessUser,
  requestEmployeeId: string,
  requestUserId: string,
  viewerEmployeeId: string | null,
  links: readonly ManagerLink[],
) {
  if (user.id === requestUserId) {
    return user.roles.includes("SUPER_ADMIN");
  }
  if (!hasPermission(user, "leave.approve")) {
    return false;
  }
  if (canReadAllLeave(user)) {
    return true;
  }
  return canViewEmployee(user, requestEmployeeId, viewerEmployeeId, links);
}
