export const MAX_HIERARCHY_WALK = 256;

export type HierarchyNode = {
  id: string;
  parentId: string | null;
};

export function wouldCreateIssueCycle(
  issueId: string,
  parentId: string | null,
  parentById: ReadonlyMap<string, string | null>,
) {
  if (!parentId) {
    return false;
  }
  if (parentId === issueId) {
    return true;
  }

  const seen = new Set<string>([issueId]);
  let current: string | null = parentId;
  let steps = 0;
  while (current) {
    if (seen.has(current) || steps >= MAX_HIERARCHY_WALK) {
      return true;
    }
    seen.add(current);
    current = parentById.get(current) ?? null;
    steps += 1;
  }
  return false;
}

export function collectDescendantIds(
  issueId: string,
  childrenByParent: ReadonlyMap<string, readonly string[]>,
) {
  const descendants: string[] = [];
  const seen = new Set<string>([issueId]);
  const queue = [...(childrenByParent.get(issueId) ?? [])];

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || seen.has(current)) {
      continue;
    }
    if (descendants.length >= MAX_HIERARCHY_WALK * MAX_HIERARCHY_WALK) {
      break;
    }
    seen.add(current);
    descendants.push(current);
    queue.push(...(childrenByParent.get(current) ?? []));
  }

  return descendants;
}

export function collectAncestorIds(
  issueId: string,
  parentById: ReadonlyMap<string, string | null>,
) {
  const ancestors: string[] = [];
  const seen = new Set<string>([issueId]);
  let current = parentById.get(issueId) ?? null;
  let steps = 0;

  while (current && steps < MAX_HIERARCHY_WALK) {
    if (seen.has(current)) {
      break;
    }
    seen.add(current);
    ancestors.push(current);
    current = parentById.get(current) ?? null;
    steps += 1;
  }

  return ancestors;
}

export function buildChildrenByParent(nodes: readonly HierarchyNode[]) {
  const childrenByParent = new Map<string, string[]>();
  for (const node of nodes) {
    if (!node.parentId) {
      continue;
    }
    const siblings = childrenByParent.get(node.parentId) ?? [];
    siblings.push(node.id);
    childrenByParent.set(node.parentId, siblings);
  }
  return childrenByParent;
}

export function buildParentById(nodes: readonly HierarchyNode[]) {
  return new Map(nodes.map((node) => [node.id, node.parentId]));
}

export function isEligibleParentCandidate(input: {
  candidateId: string;
  issueId: string | null;
  descendantIds: ReadonlySet<string>;
}) {
  if (input.issueId && input.candidateId === input.issueId) {
    return false;
  }
  if (input.descendantIds.has(input.candidateId)) {
    return false;
  }
  return true;
}

export function listEligibleParentIds(
  nodes: readonly HierarchyNode[],
  issueId: string | null,
) {
  const childrenByParent = buildChildrenByParent(nodes);
  const descendantIds = new Set(
    issueId ? collectDescendantIds(issueId, childrenByParent) : [],
  );
  return nodes
    .filter((node) =>
      isEligibleParentCandidate({
        candidateId: node.id,
        issueId,
        descendantIds,
      }),
    )
    .map((node) => node.id);
}
