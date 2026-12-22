import {
  ISSUE_LINK_INVERSES,
  type IssueLinkType,
} from "@/lib/project-constants";

export function inverseIssueLinkType(linkType: IssueLinkType) {
  return ISSUE_LINK_INVERSES[linkType];
}

export function isSelfIssueLink(sourceIssueId: string, targetIssueId: string) {
  return sourceIssueId === targetIssueId;
}

export function wouldCreateBlockingCycle(input: {
  sourceIssueId: string;
  targetIssueId: string;
  blockingEdges: Array<{ sourceIssueId: string; targetIssueId: string }>;
}) {
  const outgoing = new Map<string, string[]>();
  for (const edge of input.blockingEdges) {
    const list = outgoing.get(edge.sourceIssueId) ?? [];
    list.push(edge.targetIssueId);
    outgoing.set(edge.sourceIssueId, list);
  }
  const next = outgoing.get(input.sourceIssueId) ?? [];
  next.push(input.targetIssueId);
  outgoing.set(input.sourceIssueId, next);

  const seen = new Set<string>();
  const stack = [input.targetIssueId];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current === input.sourceIssueId) {
      return true;
    }
    if (seen.has(current)) {
      continue;
    }
    seen.add(current);
    for (const child of outgoing.get(current) ?? []) {
      stack.push(child);
    }
  }
  return false;
}
