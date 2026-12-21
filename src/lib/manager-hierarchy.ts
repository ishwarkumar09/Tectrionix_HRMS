export type ManagerLink = {
  id: string;
  managerId: string | null;
};

export function wouldCreateManagerCycle(
  employeeId: string,
  managerId: string | null,
  links: readonly ManagerLink[],
) {
  if (!managerId) {
    return false;
  }

  if (employeeId === managerId) {
    return true;
  }

  const managerById = new Map(links.map((link) => [link.id, link.managerId]));
  const seen = new Set<string>();
  let current: string | null = managerId;

  while (current) {
    if (current === employeeId) {
      return true;
    }
    if (seen.has(current)) {
      return true;
    }
    seen.add(current);
    current = managerById.get(current) ?? null;
  }

  return false;
}

export function collectTeamIds(
  rootEmployeeId: string,
  links: readonly ManagerLink[],
) {
  const reportsByManager = new Map<string, string[]>();

  for (const link of links) {
    if (!link.managerId) {
      continue;
    }
    const reports = reportsByManager.get(link.managerId) ?? [];
    reports.push(link.id);
    reportsByManager.set(link.managerId, reports);
  }

  const team = new Set<string>([rootEmployeeId]);
  const queue = [rootEmployeeId];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current) {
      break;
    }
    for (const reportId of reportsByManager.get(current) ?? []) {
      if (!team.has(reportId)) {
        team.add(reportId);
        queue.push(reportId);
      }
    }
  }

  return team;
}
