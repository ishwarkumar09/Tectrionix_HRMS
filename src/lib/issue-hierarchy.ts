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
  while (current) {
    if (seen.has(current)) {
      return true;
    }
    seen.add(current);
    current = parentById.get(current) ?? null;
  }
  return false;
}
