import { hasPermission } from "@/lib/permission-check";
import { canViewEmployee } from "@/lib/employee-access";
import type { ManagerLink } from "@/lib/manager-hierarchy";

type AccessUser = {
  id: string;
  permissions: readonly string[];
  roles: readonly string[];
};

export function canSubmitAttendanceCorrection(user: AccessUser) {
  return hasPermission(user, "attendance.read_self");
}

export function canReviewAttendanceCorrection(
  user: AccessUser,
  requestEmployeeId: string,
  requestUserId: string,
  viewerEmployeeId: string | null,
  links: readonly ManagerLink[],
) {
  if (user.id === requestUserId) {
    return user.roles.includes("SUPER_ADMIN");
  }

  if (hasPermission(user, "attendance.manage")) {
    return true;
  }

  if (
    hasPermission(user, "attendance.correct") &&
    canViewEmployee(user, requestEmployeeId, viewerEmployeeId, links)
  ) {
    return true;
  }

  return false;
}

export function canCancelAttendanceCorrection(
  user: AccessUser,
  requestUserId: string,
  status: string,
) {
  return (
    (status === "PENDING" || status === "PENDING_HR") && user.id === requestUserId
  );
}
