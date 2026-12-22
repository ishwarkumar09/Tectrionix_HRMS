import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { hasPermission } from "@/lib/permission-check";

type AccessUser = {
  id: string;
  permissions: readonly string[];
};

type ObjectiveAccess = {
  ownerEmployeeId: string | null;
  departmentId: string | null;
  visibility: string;
};

export async function canAccessObjective(actor: AccessUser, objective: ObjectiveAccess) {
  if (hasPermission(actor, "goals.manage") || hasPermission(actor, "employees.read_all")) {
    return true;
  }
  const viewer = await getEmployeeByUserId(actor.id);
  if (!viewer) {
    return false;
  }
  if (objective.ownerEmployeeId === viewer.id) {
    return true;
  }
  if (hasPermission(actor, "performance.review") || hasPermission(actor, "employees.read_team")) {
    const links = await listManagerLinks();
    const visible = visibleEmployeeIds(actor, viewer.id, links);
    if (objective.ownerEmployeeId && visible?.has(objective.ownerEmployeeId)) {
      return true;
    }
  }
  if (objective.visibility === "ORGANIZATION") {
    return hasPermission(actor, "goals.read_self") || hasPermission(actor, "performance.review");
  }
  if (objective.visibility === "DEPARTMENT") {
    return Boolean(viewer.departmentId && objective.departmentId === viewer.departmentId);
  }
  return false;
}
