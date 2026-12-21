import { hasAnyPermission, hasPermission } from "@/lib/permission-check";
import { collectTeamIds, type ManagerLink } from "@/lib/manager-hierarchy";

type AccessUser = {
  permissions: readonly string[];
};

export function canReadAllAttendance(user: AccessUser) {
  return hasAnyPermission(user, ["attendance.read_all", "attendance.manage"]);
}

export function visibleAttendanceEmployeeIds(
  user: AccessUser,
  viewerEmployeeId: string | null,
  links: readonly ManagerLink[],
) {
  if (canReadAllAttendance(user)) {
    return null;
  }

  if (hasPermission(user, "attendance.read_team") && viewerEmployeeId) {
    return collectTeamIds(viewerEmployeeId, links);
  }

  if (viewerEmployeeId && hasPermission(user, "attendance.read_self")) {
    return new Set([viewerEmployeeId]);
  }

  return new Set<string>();
}

export function canExportAttendance(user: AccessUser) {
  return hasAnyPermission(user, [
    "attendance.read_all",
    "attendance.manage",
    "attendance.read_team",
    "reports.read",
  ]);
}
