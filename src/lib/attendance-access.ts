import { hasAnyPermission, hasPermission } from "@/lib/permission-check";
import { canViewEmployee } from "@/lib/employee-access";
import type { ManagerLink } from "@/lib/manager-hierarchy";

type AccessUser = {
  permissions: readonly string[];
};

export function canReadOwnAttendance(user: AccessUser) {
  return hasPermission(user, "attendance.read_self");
}

export function canViewEmployeeAttendance(
  user: AccessUser,
  employeeId: string,
  viewerEmployeeId: string | null,
  links: readonly ManagerLink[],
) {
  if (viewerEmployeeId === employeeId && canReadOwnAttendance(user)) {
    return true;
  }

  if (hasAnyPermission(user, ["attendance.read_all", "attendance.manage"])) {
    return true;
  }

  if (
    hasPermission(user, "attendance.read_team") &&
    canViewEmployee(user, employeeId, viewerEmployeeId, links)
  ) {
    return true;
  }

  return false;
}
