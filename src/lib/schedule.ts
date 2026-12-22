export type ScheduleIssue = {
  id: string;
  issueKey: string;
  title?: string;
  parentId?: string | null;
  startDate: string | null;
  dueDate: string | null;
  statusCategory?: string;
  type?: string;
};

export type ScheduleLink = {
  sourceIssueId: string;
  targetIssueId: string;
  linkType: string;
  dependencyKind?: string | null;
};

export type DependencyRelation = "FS" | "SS" | "FF" | "SF";

export type DependencyEdge = {
  predecessorId: string;
  successorId: string;
  linkType: string;
  relation: DependencyRelation;
};

function relationFromKind(kind?: string | null): DependencyRelation {
  if (kind === "START_TO_START") return "SS";
  if (kind === "FINISH_TO_FINISH") return "FF";
  if (kind === "START_TO_FINISH") return "SF";
  return "FS";
}

export type DateConflict = {
  predecessorId: string;
  successorId: string;
  predecessorKey: string;
  successorKey: string;
  message: string;
};

export type CriticalPathNode = {
  id: string;
  issueKey: string;
  durationDays: number;
  earliestStart: number;
  earliestFinish: number;
  latestStart: number;
  latestFinish: number;
  slack: number;
  critical: boolean;
};

const FINISH_TO_START_TYPES = new Set(["BLOCKS", "DEPENDS_ON", "REQUIRED_BY", "IS_BLOCKED_BY"]);

export function parseIsoDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

export function formatIsoDate(utcMs: number) {
  return new Date(utcMs).toISOString().slice(0, 10);
}

export function addDays(value: string, days: number) {
  return formatIsoDate(parseIsoDate(value) + days * 86_400_000);
}

export function inclusiveDayCount(startDate: string, endDate: string) {
  return Math.max(1, Math.round((parseIsoDate(endDate) - parseIsoDate(startDate)) / 86_400_000) + 1);
}

export function issueWindow(issue: ScheduleIssue) {
  if (issue.startDate && issue.dueDate) {
    return issue.startDate <= issue.dueDate
      ? { startDate: issue.startDate, dueDate: issue.dueDate }
      : { startDate: issue.dueDate, dueDate: issue.startDate };
  }
  if (issue.startDate) {
    return { startDate: issue.startDate, dueDate: issue.startDate };
  }
  if (issue.dueDate) {
    return { startDate: issue.dueDate, dueDate: issue.dueDate };
  }
  return null;
}

export function issueDurationDays(issue: ScheduleIssue) {
  const window = issueWindow(issue);
  if (!window) {
    return 1;
  }
  return inclusiveDayCount(window.startDate, window.dueDate);
}

export function schedulingEdges(links: ScheduleLink[]): DependencyEdge[] {
  const edges: DependencyEdge[] = [];
  for (const link of links) {
    const relation = relationFromKind(link.dependencyKind);
    if (link.linkType === "BLOCKS" || link.linkType === "REQUIRED_BY") {
      edges.push({
        predecessorId: link.sourceIssueId,
        successorId: link.targetIssueId,
        linkType: link.linkType,
        relation,
      });
    } else if (link.linkType === "IS_BLOCKED_BY" || link.linkType === "DEPENDS_ON") {
      edges.push({
        predecessorId: link.targetIssueId,
        successorId: link.sourceIssueId,
        linkType: link.linkType,
        relation,
      });
    }
  }
  return edges;
}

export function finishToStartEdges(links: ScheduleLink[]): DependencyEdge[] {
  return schedulingEdges(links).filter((edge) => edge.relation === "FS");
}

export function detectDependencyCycles(edges: DependencyEdge[]) {
  const outgoing = new Map<string, string[]>();
  const nodes = new Set<string>();
  for (const edge of edges) {
    nodes.add(edge.predecessorId);
    nodes.add(edge.successorId);
    const list = outgoing.get(edge.predecessorId) ?? [];
    list.push(edge.successorId);
    outgoing.set(edge.predecessorId, list);
  }

  const cycles: string[][] = [];
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const stack: string[] = [];

  function walk(node: string) {
    if (visiting.has(node)) {
      const start = stack.indexOf(node);
      cycles.push(stack.slice(start).concat(node));
      return;
    }
    if (visited.has(node)) {
      return;
    }
    visiting.add(node);
    stack.push(node);
    for (const next of outgoing.get(node) ?? []) {
      walk(next);
    }
    stack.pop();
    visiting.delete(node);
    visited.add(node);
  }

  for (const node of nodes) {
    walk(node);
  }
  return cycles;
}

export function dateConflictWarnings(issues: ScheduleIssue[], edges: DependencyEdge[]): DateConflict[] {
  const byId = new Map(issues.map((issue) => [issue.id, issue]));
  const warnings: DateConflict[] = [];
  for (const edge of edges) {
    const predecessor = byId.get(edge.predecessorId);
    const successor = byId.get(edge.successorId);
    if (!predecessor || !successor) {
      continue;
    }
    const predWindow = issueWindow(predecessor);
    const succWindow = issueWindow(successor);
    if (!predWindow || !succWindow) {
      continue;
    }
    const conflict =
      edge.relation === "SS"
        ? predWindow.startDate > succWindow.startDate
        : edge.relation === "FF"
          ? predWindow.dueDate > succWindow.dueDate
          : edge.relation === "SF"
            ? predWindow.startDate > succWindow.dueDate
            : predWindow.dueDate >= succWindow.startDate;
    if (conflict) {
      warnings.push({
        predecessorId: predecessor.id,
        successorId: successor.id,
        predecessorKey: predecessor.issueKey,
        successorKey: successor.issueKey,
        message:
          edge.relation === "FS"
            ? `${successor.issueKey} starts on ${succWindow.startDate}, before ${predecessor.issueKey} finishes on ${predWindow.dueDate}. Dates were not moved.`
            : `${successor.issueKey} conflicts with ${predecessor.issueKey} under ${edge.relation} scheduling. Dates were not moved.`,
      });
    }
  }
  return warnings;
}

export function rollupParentWindows(issues: ScheduleIssue[]) {
  const children = new Map<string, ScheduleIssue[]>();
  for (const issue of issues) {
    if (!issue.parentId) {
      continue;
    }
    const list = children.get(issue.parentId) ?? [];
    list.push(issue);
    children.set(issue.parentId, list);
  }

  const windows = new Map<string, { startDate: string; dueDate: string }>();

  function resolve(issue: ScheduleIssue): { startDate: string; dueDate: string } | null {
    if (windows.has(issue.id)) {
      return windows.get(issue.id) ?? null;
    }
    const own = issueWindow(issue);
    const childWindows = (children.get(issue.id) ?? [])
      .map((child) => resolve(child))
      .filter((window): window is { startDate: string; dueDate: string } => Boolean(window));
    const candidates = [...(own ? [own] : []), ...childWindows];
    if (candidates.length === 0) {
      return null;
    }
    const startDate = candidates.map((item) => item.startDate).sort()[0];
    const dueDate = candidates.map((item) => item.dueDate).sort().at(-1)!;
    const window = { startDate, dueDate };
    windows.set(issue.id, window);
    return window;
  }

  for (const issue of issues) {
    resolve(issue);
  }
  return windows;
}

function topologicalOrder(nodeIds: string[], edges: DependencyEdge[]) {
  const incoming = new Map(nodeIds.map((id) => [id, 0]));
  const outgoing = new Map(nodeIds.map((id) => [id, [] as string[]]));
  for (const edge of edges) {
    if (!incoming.has(edge.predecessorId) || !incoming.has(edge.successorId)) {
      continue;
    }
    outgoing.get(edge.predecessorId)!.push(edge.successorId);
    incoming.set(edge.successorId, (incoming.get(edge.successorId) ?? 0) + 1);
  }
  const queue = nodeIds.filter((id) => (incoming.get(id) ?? 0) === 0);
  const order: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    order.push(current);
    for (const next of outgoing.get(current) ?? []) {
      const remaining = (incoming.get(next) ?? 1) - 1;
      incoming.set(next, remaining);
      if (remaining === 0) {
        queue.push(next);
      }
    }
  }
  return order.length === nodeIds.length ? order : null;
}

export function computeCriticalPath(issues: ScheduleIssue[], links: ScheduleLink[]) {
  const scheduled = issues.filter((issue) => issueWindow(issue));
  const scheduledIds = new Set(scheduled.map((issue) => issue.id));
  const edges = finishToStartEdges(links).filter(
    (edge) => scheduledIds.has(edge.predecessorId) && scheduledIds.has(edge.successorId),
  );
  const cycles = detectDependencyCycles(edges);
  if (cycles.length > 0) {
    return {
      cycles,
      nodes: [] as CriticalPathNode[],
      path: [] as string[],
      projectDurationDays: 0,
      documentedLogic:
        "Critical path uses finish-to-start links (blocks, is blocked by, depends on, required by) and inclusive planned durations. A cycle prevents calculation.",
    };
  }

  const order = topologicalOrder(
    scheduled.map((issue) => issue.id),
    edges,
  );
  if (!order) {
    return {
      cycles: [["unresolved"]],
      nodes: [] as CriticalPathNode[],
      path: [] as string[],
      projectDurationDays: 0,
      documentedLogic:
        "Critical path uses finish-to-start links and inclusive planned durations. The graph could not be ordered.",
    };
  }

  const predecessors = new Map<string, string[]>();
  const successors = new Map<string, string[]>();
  for (const issue of scheduled) {
    predecessors.set(issue.id, []);
    successors.set(issue.id, []);
  }
  for (const edge of edges) {
    predecessors.get(edge.successorId)!.push(edge.predecessorId);
    successors.get(edge.predecessorId)!.push(edge.successorId);
  }

  const duration = new Map(scheduled.map((issue) => [issue.id, issueDurationDays(issue)]));
  const earliestStart = new Map<string, number>();
  const earliestFinish = new Map<string, number>();
  for (const id of order) {
    const preds = predecessors.get(id) ?? [];
    const start = preds.length === 0 ? 0 : Math.max(...preds.map((pred) => earliestFinish.get(pred) ?? 0));
    earliestStart.set(id, start);
    earliestFinish.set(id, start + (duration.get(id) ?? 1));
  }
  const projectDurationDays = Math.max(0, ...[...earliestFinish.values()]);
  const latestFinish = new Map<string, number>();
  const latestStart = new Map<string, number>();
  for (const id of [...order].reverse()) {
    const succs = successors.get(id) ?? [];
    const finish =
      succs.length === 0 ? projectDurationDays : Math.min(...succs.map((succ) => latestStart.get(succ) ?? projectDurationDays));
    latestFinish.set(id, finish);
    latestStart.set(id, finish - (duration.get(id) ?? 1));
  }

  const nodes: CriticalPathNode[] = scheduled.map((issue) => {
    const slack = (latestStart.get(issue.id) ?? 0) - (earliestStart.get(issue.id) ?? 0);
    return {
      id: issue.id,
      issueKey: issue.issueKey,
      durationDays: duration.get(issue.id) ?? 1,
      earliestStart: earliestStart.get(issue.id) ?? 0,
      earliestFinish: earliestFinish.get(issue.id) ?? 0,
      latestStart: latestStart.get(issue.id) ?? 0,
      latestFinish: latestFinish.get(issue.id) ?? 0,
      slack,
      critical: slack === 0,
    };
  });

  const path = nodes.filter((node) => node.critical).map((node) => node.issueKey);
  return {
    cycles,
    nodes,
    path,
    projectDurationDays,
    documentedLogic:
      "Critical path is the zero-slack chain from a finish-to-start dependency graph. Durations are inclusive planned days from start and due dates. Dates are not auto-moved.",
  };
}

export function timelineRange(issues: ScheduleIssue[], fallbackStart: string, fallbackEnd: string) {
  const dates = issues.flatMap((issue) => {
    const window = issueWindow(issue);
    return window ? [window.startDate, window.dueDate] : [];
  });
  if (dates.length === 0) {
    return { startDate: fallbackStart, endDate: fallbackEnd };
  }
  dates.sort();
  return { startDate: dates[0], endDate: dates.at(-1)! };
}

export function eachTimelineTick(startDate: string, endDate: string, scale: string) {
  const ticks: string[] = [];
  let cursor = startDate;
  const step = scale === "day" ? 1 : scale === "week" ? 7 : scale === "month" ? 30 : scale === "quarter" ? 91 : 365;
  while (cursor <= endDate) {
    ticks.push(cursor);
    cursor = addDays(cursor, step);
    if (ticks.length > 400) {
      break;
    }
  }
  if (ticks.at(-1) !== endDate) {
    ticks.push(endDate);
  }
  return ticks;
}

export function barOffsetPercent(rangeStart: string, rangeEnd: string, value: string) {
  const total = Math.max(1, parseIsoDate(rangeEnd) - parseIsoDate(rangeStart));
  const offset = parseIsoDate(value) - parseIsoDate(rangeStart);
  return Math.min(100, Math.max(0, (offset / total) * 100));
}

export function isSchedulingLink(linkType: string) {
  return FINISH_TO_START_TYPES.has(linkType);
}
