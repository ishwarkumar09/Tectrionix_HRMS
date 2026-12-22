"use client";

import { useMemo, useState, useTransition, type DragEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { moveBoardIssueAction } from "@/actions/issues/board";
import { FilterBar } from "@/components/ui/filter-bar";
import {
  applyOptimisticMove,
  groupIssuesByStatus,
  issueMatchesBoardFilters,
  neighborsForDrop,
  type BoardFilters,
  type BoardIssue,
  type BoardStatus,
} from "@/lib/board";
import { ISSUE_PRIORITIES, ISSUE_TYPES } from "@/lib/project-constants";
import { issuePriorityLabel, issueTypeLabel } from "@/lib/status-labels";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { filterControlClassName } from "@/components/ui/field";
import { rankBetween, sortByRank } from "@/lib/rank";

export function SprintBoard({
  projectId,
  issues,
  statuses,
  assignees,
  movableIssueIds,
  wipLimits = {},
}: {
  projectId: string;
  issues: BoardIssue[];
  statuses: BoardStatus[];
  assignees: Array<{ id: string; label: string }>;
  movableIssueIds: string[];
  wipLimits?: Record<string, number>;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [optimisticIssues, setOptimisticIssues] = useState<BoardIssue[] | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [filters, setFilters] = useState<BoardFilters>(() => ({
    q: searchParams.get("q") ?? undefined,
    assigneeId: searchParams.get("assigneeId") ?? undefined,
    priority: searchParams.get("priority") ?? undefined,
    type: searchParams.get("type") ?? undefined,
    blocked:
      searchParams.get("blocked") === "true" || searchParams.get("blocked") === "false"
        ? (searchParams.get("blocked") as "true" | "false")
        : undefined,
  }));

  function updateFilters(next: BoardFilters) {
    setFilters(next);
    const params = new URLSearchParams(searchParams.toString());
    for (const key of ["q", "assigneeId", "priority", "type", "blocked"] as const) {
      const value = next[key];
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    }
    const query = params.toString();
    router.replace(query ? `/projects/${projectId}/board?${query}` : `/projects/${projectId}/board`, {
      scroll: false,
    });
  }
  const [warning, setWarning] = useState<{
    issue: BoardIssue;
    status: BoardStatus;
    previousIssueId: string | null;
    nextIssueId: string | null;
    count: number;
  } | null>(null);
  const movable = useMemo(() => new Set(movableIssueIds), [movableIssueIds]);
  const issuesKey = issues
    .map((issue) => `${issue.id}:${issue.statusId}:${issue.rankOrder}`)
    .join("|");
  const [syncedKey, setSyncedKey] = useState(issuesKey);
  if (issuesKey !== syncedKey) {
    setSyncedKey(issuesKey);
    setOptimisticIssues(null);
  }
  const boardIssues = optimisticIssues ?? issues;

  const visibleIssues = boardIssues.filter((issue) => issueMatchesBoardFilters(issue, filters));
  const columns = groupIssuesByStatus(visibleIssues, statuses);

  function persistMove(
    issue: BoardIssue,
    status: BoardStatus,
    previousIssueId: string | null,
    nextIssueId: string | null,
    acknowledgeIncompleteDescendants = false,
  ) {
    if (!movable.has(issue.id) || pending) {
      return;
    }

    const previous = previousIssueId
      ? boardIssues.find((row) => row.id === previousIssueId)
      : null;
    const next = nextIssueId ? boardIssues.find((row) => row.id === nextIssueId) : null;
    const snapshot = boardIssues;
    const rankOrder = rankBetween(previous?.rankOrder ?? null, next?.rankOrder ?? null);

    setError(null);
    setOptimisticIssues(
      applyOptimisticMove(boardIssues, {
        issueId: issue.id,
        statusId: status.id,
        statusName: status.name,
        statusCategory: status.category,
        previousIssueId,
        nextIssueId,
        rankOrder,
      }),
    );

    startTransition(async () => {
      const result = await moveBoardIssueAction({
        issueId: issue.id,
        statusId: status.id,
        previousIssueId: previousIssueId ?? undefined,
        nextIssueId: nextIssueId ?? undefined,
        acknowledgeIncompleteDescendants,
      });
      if (!result.success) {
        setOptimisticIssues(null);
        if (result.code === "INCOMPLETE_DESCENDANTS") {
          setWarning({
            issue,
            status,
            previousIssueId,
            nextIssueId,
            count: result.incompleteDescendants ?? 0,
          });
          return;
        }
        setError(result.error);
        return;
      }
      setOptimisticIssues((current) =>
        (current ?? snapshot).map((row) =>
          row.id === issue.id ? { ...row, rankOrder: result.data.rankOrder } : row,
        ),
      );
      router.refresh();
    });
  }

  function dropOnColumn(status: BoardStatus, targetIssueId: string | null) {
    if (!draggingId) {
      return;
    }
    const issue = boardIssues.find((row) => row.id === draggingId);
    if (!issue) {
      return;
    }
    const columnIssues = sortByRank(boardIssues.filter((row) => row.statusId === status.id));
    const neighbors = neighborsForDrop(columnIssues, issue.id, targetIssueId);
    persistMove(issue, status, neighbors.previousIssueId, neighbors.nextIssueId);
    setDraggingId(null);
  }

  return (
    <div className="space-y-4">
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <FilterBar>
        <input
          value={filters.q ?? ""}
          onChange={(event) => updateFilters({ ...filters, q: event.target.value || undefined })}
          placeholder="Search key or title"
          className={filterControlClassName}
        />
        <select
          value={filters.assigneeId ?? ""}
          onChange={(event) =>
            updateFilters({
              ...filters,
              assigneeId: event.target.value || undefined,
            })
          }
          className={filterControlClassName}
        >
          <option value="">All assignees</option>
          {assignees.map((assignee) => (
            <option key={assignee.id} value={assignee.id}>
              {assignee.label}
            </option>
          ))}
        </select>
        <select
          value={filters.priority ?? ""}
          onChange={(event) =>
            updateFilters({
              ...filters,
              priority: event.target.value || undefined,
            })
          }
          className={filterControlClassName}
        >
          <option value="">All priorities</option>
          {ISSUE_PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {issuePriorityLabel(priority)}
            </option>
          ))}
        </select>
        <select
          value={filters.type ?? ""}
          onChange={(event) =>
            updateFilters({
              ...filters,
              type: event.target.value || undefined,
            })
          }
          className={filterControlClassName}
        >
          <option value="">All types</option>
          {ISSUE_TYPES.map((type) => (
            <option key={type} value={type}>
              {issueTypeLabel(type)}
            </option>
          ))}
        </select>
        <select
          value={filters.blocked ?? ""}
          onChange={(event) =>
            updateFilters({
              ...filters,
              blocked:
                event.target.value === "true" || event.target.value === "false"
                  ? event.target.value
                  : undefined,
            })
          }
          className={filterControlClassName}
        >
          <option value="">Blocked: any</option>
          <option value="true">Blocked</option>
          <option value="false">Not blocked</option>
        </select>
      </FilterBar>

      <div className="flex gap-4 overflow-x-auto pb-2">
        {statuses.map((status) => {
          const columnIssues = columns.get(status.id) ?? [];
          return (
            <section
              key={status.id}
              className="min-h-80 w-72 shrink-0 rounded-2xl border border-border bg-card p-4"
              onDragOver={(event: DragEvent<HTMLElement>) => {
                if (draggingId) {
                  event.preventDefault();
                }
              }}
              onDrop={(event: DragEvent<HTMLElement>) => {
                event.preventDefault();
                dropOnColumn(status, null);
              }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-sm font-medium">
                  <span
                    className="mr-2 inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: status.color ?? "#71717a" }}
                  />
                  {status.name}
                </h2>
                <span className="text-xs text-muted-foreground">
                  {columnIssues.length}
                  {wipLimits[status.id] != null && wipLimits[status.id]! > 0
                    ? ` / ${wipLimits[status.id]}`
                    : ""}
                  {wipLimits[status.id] != null &&
                  wipLimits[status.id]! > 0 &&
                  columnIssues.length > wipLimits[status.id]!
                    ? " · Over WIP"
                    : ""}
                </span>
              </div>
              <ul className="space-y-2">
                {columnIssues.map((issue) => (
                  <li
                    key={issue.id}
                    draggable={movable.has(issue.id) && !pending}
                    onDragStart={() => setDraggingId(issue.id)}
                    onDragEnd={() => setDraggingId(null)}
                    onDragOver={(event) => {
                      if (draggingId) {
                        event.preventDefault();
                        event.stopPropagation();
                      }
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      dropOnColumn(status, issue.id);
                    }}
                    className={`rounded-xl border bg-background p-3 text-sm ${
                      issue.isBlocked ? "border-danger" : "border-border"
                    }`}
                  >
                    <Link
                      href={`/projects/${projectId}?issue=${issue.id}`}
                      className="font-medium underline"
                    >
                      {issue.parentId ? "↳ " : ""}
                      {issue.issueKey} · {issue.title}
                    </Link>
                    <p className="mt-1 text-muted-foreground">
                      {issueTypeLabel(issue.type)} · {issuePriorityLabel(issue.priority)}
                      {issue.storyPoints != null ? ` · ${issue.storyPoints} pts` : ""}
                      {issue.assigneeName ? ` · ${issue.assigneeName}` : " · Unassigned"}
                      {issue.isBlocked ? " · Blocked" : ""}
                      {issue.parentId ? " · Child" : ""}
                      {issue.totalDescendants > 0
                        ? ` · ${issue.completedDescendants}/${issue.totalDescendants}`
                        : ""}
                    </p>
                    {movable.has(issue.id) ? (
                      <select
                        aria-label={`Move ${issue.issueKey}`}
                        value={issue.statusId}
                        disabled={pending}
                        onChange={(event) => {
                          const nextStatus = statuses.find((row) => row.id === event.target.value);
                          if (!nextStatus) {
                            return;
                          }
                          const columnIssuesForStatus = sortByRank(
                            boardIssues.filter((row) => row.statusId === nextStatus.id),
                          );
                          const neighbors = neighborsForDrop(
                            columnIssuesForStatus,
                            issue.id,
                            null,
                          );
                          persistMove(
                            issue,
                            nextStatus,
                            neighbors.previousIssueId,
                            neighbors.nextIssueId,
                          );
                        }}
                        className="mt-2 w-full rounded-lg border border-input-border bg-input px-2 py-1 text-xs"
                      >
                        {statuses.map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.name}
                          </option>
                        ))}
                      </select>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <Dialog
        open={warning !== null}
        title="Incomplete descendants"
        onClose={() => setWarning(null)}
      >
        <p className="text-sm text-muted-foreground">
          {warning?.count ?? 0} descendant issue{(warning?.count ?? 0) === 1 ? "" : "s"} still
          incomplete. Continue to complete only this issue.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setWarning(null)}>
            Cancel
          </Button>
          <Button
            loading={pending}
            disabled={!warning}
            onClick={() => {
              if (!warning) {
                return;
              }
              persistMove(
                warning.issue,
                warning.status,
                warning.previousIssueId,
                warning.nextIssueId,
                true,
              );
              setWarning(null);
            }}
          >
            Continue
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
