export const TEAM_MEMBER_ROLES = ["LEAD", "MEMBER"] as const;
export type TeamMemberRole = (typeof TEAM_MEMBER_ROLES)[number];

export type TeamLink = {
  id: string;
  parentTeamId: string | null;
};

export type TeamTreeNode<T extends { id: string; parentTeamId: string | null }> = T & {
  children: TeamTreeNode<T>[];
};

export function wouldCreateTeamCycle(
  teamId: string,
  parentTeamId: string | null,
  links: readonly TeamLink[],
) {
  if (!parentTeamId) {
    return false;
  }
  if (teamId === parentTeamId) {
    return true;
  }

  const parentById = new Map(links.map((link) => [link.id, link.parentTeamId]));
  const seen = new Set<string>();
  let current: string | null = parentTeamId;

  while (current) {
    if (current === teamId) {
      return true;
    }
    if (seen.has(current)) {
      return true;
    }
    seen.add(current);
    current = parentById.get(current) ?? null;
  }

  return false;
}

export function buildTeamTree<T extends { id: string; parentTeamId: string | null; name: string }>(
  teams: readonly T[],
): TeamTreeNode<T>[] {
  const nodes = new Map<string, TeamTreeNode<T>>(
    teams.map((team) => [team.id, { ...team, children: [] }]),
  );
  const roots: TeamTreeNode<T>[] = [];

  for (const node of nodes.values()) {
    const parent = node.parentTeamId ? nodes.get(node.parentTeamId) : undefined;
    if (parent && parent.id !== node.id) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortNodes = (items: TeamTreeNode<T>[]) => {
    items.sort((left, right) => left.name.localeCompare(right.name));
    for (const item of items) {
      sortNodes(item.children);
    }
  };
  sortNodes(roots);
  return roots;
}

export type ReportingPerson = {
  id: string;
  managerId: string | null;
  name: string;
};

export type ReportingTreeNode = ReportingPerson & {
  reports: ReportingTreeNode[];
};

export function buildReportingTree(people: readonly ReportingPerson[]): ReportingTreeNode[] {
  const nodes = new Map<string, ReportingTreeNode>(
    people.map((person) => [person.id, { ...person, reports: [] }]),
  );
  const roots: ReportingTreeNode[] = [];

  for (const node of nodes.values()) {
    const manager = node.managerId ? nodes.get(node.managerId) : undefined;
    if (manager && manager.id !== node.id) {
      manager.reports.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortNodes = (items: ReportingTreeNode[]) => {
    items.sort((left, right) => left.name.localeCompare(right.name));
    for (const item of items) {
      sortNodes(item.reports);
    }
  };
  sortNodes(roots);
  return roots;
}
