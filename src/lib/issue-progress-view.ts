import type { IssueProgress } from "@/lib/issue-progress";

export function attachHierarchyMeta<T extends { id: string }>(
  items: T[],
  childrenByParent: ReadonlyMap<string, readonly string[]>,
  progressById: ReadonlyMap<string, IssueProgress>,
) {
  return items.map((item) => {
    const progress = progressById.get(item.id);
    return {
      ...item,
      childCount: childrenByParent.get(item.id)?.length ?? 0,
      completedDescendants: progress?.completedDescendants ?? 0,
      totalDescendants: progress?.totalDescendants ?? 0,
      progressPercent: progress?.percent ?? 0,
    };
  });
}
