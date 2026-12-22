import { hasAnyPermission, hasPermission } from "@/lib/permission-check";
import { collectTeamIds, type ManagerLink } from "@/lib/manager-hierarchy";

type AccessUser = {
  permissions: readonly string[];
};

export function canReadAllShifts(user: AccessUser) {
  return hasAnyPermission(user, ["shifts.manage", "employees.read_all"]);
}

export function visibleShiftEmployeeIds(
  user: AccessUser,
  viewerEmployeeId: string | null,
  links: readonly ManagerLink[],
) {
  if (canReadAllShifts(user)) {
    return null;
  }
  if (hasPermission(user, "shifts.read_team") && viewerEmployeeId) {
    return collectTeamIds(viewerEmployeeId, links);
  }
  if (viewerEmployeeId && hasPermission(user, "shifts.read_self")) {
    return new Set([viewerEmployeeId]);
  }
  return new Set<string>();
}
