"use client";

import { useMemo, useState, useTransition, type DragEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { moveIssueToSprintAction } from "@/actions/sprints/sprints";
import { CompleteSprintModal } from "@/components/backlog/complete-sprint-modal";
import {
  DeletePlannedSprintButton,
  SprintEditForm,
  StartSprintButton,
} from "@/components/backlog/sprint-forms";
import { isCapacityExceeded, splitSprintIssues, sumStoryPoints } from "@/lib/sprint-planning";
import { filterControlClassName } from "@/components/ui/field";
import { formatDate } from "@/lib/format";
import { issuePriorityLabel, issueTypeLabel } from "@/lib/status-labels";

type PlanningIssue = {
  id: string;
  issueKey: string;
  title: string;
  type: string;
  priority: string;
  statusName: string;
  statusCategory: string;
  sprintId: string | null;
  assigneeName: string | null;
  storyPoints: number | null;
  isBlocked: boolean;
  parentId?: string | null;
  childCount?: number;
  completedDescendants?: number;
  totalDescendants?: number;
};

type PlanningSprint = {
  id: string;
  name: string;
  goal: string | null;
  startDate: string | null;
  endDate: string | null;
  capacityPoints: number;
  status: string;
  committedPoints: number | null;
  completedPoints: number | null;
};

type HistoryRow = {
  issueKey: string;
  title: string;
  storyPoints: number | null;
  wasCompleted: boolean;
};

function CapacityBar({
  used,
  capacity,
}: {
  used: number;
  capacity: number;
}) {
  const exceeded = isCapacityExceeded(used, capacity);
  const width = capacity <= 0 ? 100 : Math.min(100, Math.round((used / capacity) * 100));
  return (
    <div className="mt-3 space-y-1">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>
          {used} / {capacity} story points
        </span>
        {exceeded ? <span className="text-danger">Over capacity</span> : null}
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-border">
        <div
          className={`h-full ${exceeded ? "bg-danger" : "bg-primary"}`}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}

export function BacklogBoard({
  projectId,
  issues,
  sprints,
  historyBySprint,
  canManage,
  canMove,
}: {
  projectId: string;
  issues: PlanningIssue[];
  sprints: PlanningSprint[];
  historyBySprint: Record<string, HistoryRow[]>;
  canManage: boolean;
  canMove: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const activeSprint = sprints.find((sprint) => sprint.status === "ACTIVE") ?? null;
  const plannedSprints = sprints.filter((sprint) => sprint.status === "PLANNED");
  const completedSprints = sprints.filter((sprint) => sprint.status === "COMPLETED");
  const nextPlanned = plannedSprints[0] ?? null;

  const destinations = useMemo(
    () => [
      { id: "", label: "Backlog" },
      ...(activeSprint ? [{ id: activeSprint.id, label: activeSprint.name }] : []),
      ...plannedSprints.map((sprint) => ({ id: sprint.id, label: sprint.name })),
    ],
    [activeSprint, plannedSprints],
  );

  function moveIssue(issueId: string, sprintId: string | null) {
    if (!canMove) {
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await moveIssueToSprintAction(issueId, sprintId);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function matchesQuery(issue: PlanningIssue) {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return true;
    }
    return `${issue.issueKey} ${issue.title}`.toLowerCase().includes(normalized);
  }

  function renderIssues(sectionIssues: PlanningIssue[], emptyLabel: string) {
    const visibleIssues = sectionIssues.filter(matchesQuery);
    if (visibleIssues.length === 0) {
      return (
        <p className="mt-3 text-sm text-muted-foreground">
          {sectionIssues.length === 0 ? emptyLabel : "No issues match the current search."}
        </p>
      );
    }
    return (
      <ul className="mt-3 space-y-2">
        {visibleIssues.map((issue) => (
          <li
            key={issue.id}
            draggable={canMove && !pending && !issue.parentId}
            onDragStart={() => setDraggingId(issue.id)}
            onDragEnd={() => setDraggingId(null)}
            className="rounded-xl border border-border bg-background p-3 text-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <Link href={`/projects/${projectId}?issue=${issue.id}`} className="font-medium underline">
                {issue.parentId ? "↳ " : ""}
                {issue.issueKey} · {issue.title}
              </Link>
              {canMove && !issue.parentId ? (
                <select
                  aria-label={`Move ${issue.issueKey}`}
                  defaultValue={issue.sprintId ?? ""}
                  disabled={pending}
                  onChange={(event) =>
                    moveIssue(issue.id, event.target.value.length === 0 ? null : event.target.value)
                  }
                  className="h-8 rounded-lg border border-input-border bg-input px-2 text-xs"
                >
                  {destinations.map((destination) => (
                    <option key={destination.id || "backlog"} value={destination.id}>
                      {destination.label}
                    </option>
                  ))}
                </select>
              ) : issue.parentId ? (
                <span className="text-xs text-muted-foreground">Follows parent sprint</span>
              ) : null}
            </div>
            <p className="mt-1 text-muted-foreground">
              {issueTypeLabel(issue.type)} · {issuePriorityLabel(issue.priority)} · {issue.statusName}
              {issue.assigneeName ? ` · ${issue.assigneeName}` : ""}
              {issue.storyPoints != null ? ` · ${issue.storyPoints} pts` : ""}
              {issue.isBlocked ? " · Blocked" : ""}
              {issue.parentId ? " · Child issue" : ""}
              {issue.totalDescendants
                ? ` · ${issue.completedDescendants ?? 0}/${issue.totalDescendants}`
                : ""}
            </p>
          </li>
        ))}
      </ul>
    );
  }

  function dropProps(sprintId: string | null) {
    return {
      onDragOver: (event: DragEvent<HTMLElement>) => {
        if (canMove) {
          event.preventDefault();
        }
      },
      onDrop: (event: DragEvent<HTMLElement>) => {
        event.preventDefault();
        if (draggingId) {
          moveIssue(draggingId, sprintId);
        }
        setDraggingId(null);
      },
    };
  }

  const backlogIssues = issues.filter((issue) => issue.sprintId === null);

  return (
    <div className="space-y-6">
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search key or title"
        aria-label="Search backlog issues"
        className={`${filterControlClassName} w-full sm:max-w-xs`}
      />

      <section
        className="rounded-2xl border border-border bg-card p-5"
        {...(activeSprint ? dropProps(activeSprint.id) : {})}
      >
        <h2 className="text-sm font-medium text-muted">Active sprint</h2>
        {activeSprint ? (
          <>
            <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-medium">{activeSprint.name}</p>
                <p className="text-sm text-muted-foreground">
                  {activeSprint.goal ?? "No goal"}
                  {activeSprint.startDate ? ` · ${formatDate(activeSprint.startDate)}` : ""}
                  {activeSprint.endDate ? ` → ${formatDate(activeSprint.endDate)}` : ""}
                </p>
              </div>
              {canManage ? (
                <CompleteSprintModal
                  sprintId={activeSprint.id}
                  sprintName={activeSprint.name}
                  completed={splitSprintIssues(
                    issues.filter((issue) => issue.sprintId === activeSprint.id),
                  ).completed}
                  unfinished={splitSprintIssues(
                    issues.filter((issue) => issue.sprintId === activeSprint.id),
                  ).unfinished}
                  nextPlannedSprintName={nextPlanned?.name ?? null}
                />
              ) : null}
            </div>
            <CapacityBar
              used={sumStoryPoints(issues.filter((issue) => issue.sprintId === activeSprint.id))}
              capacity={activeSprint.capacityPoints}
            />
            {canManage ? <SprintEditForm projectId={projectId} sprint={activeSprint} /> : null}
            {renderIssues(
              issues.filter((issue) => issue.sprintId === activeSprint.id),
              "No issues in the active sprint.",
            )}
          </>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">No active sprint.</p>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-medium text-muted">Planned sprints</h2>
        {plannedSprints.length === 0 ? (
          <p className="text-sm text-muted-foreground">No planned sprints.</p>
        ) : (
          plannedSprints.map((sprint) => {
            const sprintIssues = issues.filter((issue) => issue.sprintId === sprint.id);
            return (
              <article
                key={sprint.id}
                className="rounded-2xl border border-border bg-card p-5"
                {...dropProps(sprint.id)}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{sprint.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {sprint.goal ?? "No goal"}
                      {sprint.startDate ? ` · ${formatDate(sprint.startDate)}` : ""}
                      {sprint.endDate ? ` → ${formatDate(sprint.endDate)}` : ""}
                    </p>
                  </div>
                  {canManage ? (
                    <div className="flex flex-wrap gap-2">
                      <StartSprintButton sprintId={sprint.id} />
                      <DeletePlannedSprintButton sprintId={sprint.id} />
                    </div>
                  ) : null}
                </div>
                <CapacityBar used={sumStoryPoints(sprintIssues)} capacity={sprint.capacityPoints} />
                {canManage ? <SprintEditForm projectId={projectId} sprint={sprint} /> : null}
                {renderIssues(sprintIssues, "Drop issues here to plan this sprint.")}
              </article>
            );
          })
        )}
      </section>

      <section className="rounded-2xl border border-border bg-card p-5" {...dropProps(null)}>
        <h2 className="text-sm font-medium text-muted">Backlog</h2>
        {renderIssues(backlogIssues, "No issues in the backlog.")}
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium text-muted">Sprint history</h2>
        {completedSprints.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No completed sprints yet.</p>
        ) : (
          <ul className="mt-3 space-y-4">
            {completedSprints.map((sprint) => (
              <li key={sprint.id} className="rounded-xl border border-border p-4 text-sm">
                <p className="font-medium">{sprint.name}</p>
                <p className="text-muted-foreground">
                  Committed {sprint.committedPoints ?? 0} · Completed {sprint.completedPoints ?? 0}
                </p>
                <ul className="mt-2 space-y-1">
                  {(historyBySprint[sprint.id] ?? []).map((row) => (
                    <li key={`${sprint.id}-${row.issueKey}`}>
                      {row.issueKey} · {row.title}
                      {row.storyPoints != null ? ` · ${row.storyPoints} pts` : ""}
                      {row.wasCompleted ? " · Done" : " · Unfinished"}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
