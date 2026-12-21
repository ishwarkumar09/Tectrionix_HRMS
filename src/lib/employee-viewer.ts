import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { visibleEmployeeIds } from "@/lib/employee-access";
import type { CurrentUser } from "@/lib/session";

export async function getViewerEmployeeScope(user: CurrentUser) {
  const viewerEmployee = await getEmployeeByUserId(user.id);
  const links = await listManagerLinks();
  const visibleIds = visibleEmployeeIds(
    user,
    viewerEmployee?.id ?? null,
    links,
  );

  return {
    viewerEmployee,
    links,
    visibleIds,
  };
}
