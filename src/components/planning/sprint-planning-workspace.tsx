"use client";

import { useMemo, useState, useTransition, type DragEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { moveIssueToSprintAction } from "@/actions/sprints/sprints";
import { StartSprintButton } from "@/components/backlog/sprint-forms";
import { aggregateStoryPoints, capacityAggregationLabel } from "@/lib/capacity";
import { isCapacityExceeded } from "@/lib/sprint-planning";
import { filterControlClassName } from "@/components/ui/field";
import { issuePriorityLabel, issueTypeLabel } from "@/lib/status-labels";

type PlanningIssue = {
  id: string;
  issueKey: string;
  title: string;
  type: string;
  priority: string;
  sprintId: string | null;
  assigneeId?: string | null;
  assigneeName: string | null;
  storyPoints: number | null;
  isBlocked: boolean;
  parentId?: string | null;
};

type CapacityPerson = {
  userId: string;
  name: string;
  role: string;
  workingDays: number;
  leaveDays: number;
  capacityHours: number;
  assignedPoints: number;
};

export function SprintPlanningWorkspace({
  projectId,
  sprint,
  issues,
  people,
  canMove,
  canManage,
  capacityAggregation,
}: {
  projectId: string;
  sprint: {
    id: string;
    name: string;
    goal: string | null;
    startDate: string | null;
    endDate: string | null;
    capacityPoints: number;
    status: string;
  };
  issues: PlanningIssue[];
  people: CapacityPerson[];
  canMove: boolean;
  canManage: boolean;
  capacityAggregation: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const backlog = issues.filter((issue) => issue.sprintId === null);
  const sprintIssues = issues.filter((issue) => issue.sprintId === sprint.id);
  const committed = aggregateStoryPoints(sprintIssues, capacityAggregation);
  const unassigned = sprintIssues.filter((issue) => !issue.assigneeId).length;
  const blocked = sprintIssues.filter((issue) => issue.isBlocked).length;

  const visibleBacklog = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return backlog;
    }
    return backlog.filter((issue) => `${issue.issueKey} ${issue.title}`.toLowerCase().includes(normalized));
  }, [backlog, query]);

  function moveIssue(issueId: string, sprintId: string | null) {
    if (!canMove) {
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await moveIssueToSprintAction(issueId, sprintId, "Planning workspace");
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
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

  function renderIssue(issue: PlanningIssue) {
    return (
      <li
        key={issue.id}
        draggable={canMove && !pending && !issue.parentId}
        onDragStart={() => setDraggingId(issue.id)}
        onDragEnd={() => setDraggingId(null)}
        className="rounded-xl border border-border bg-background p-3 text-sm"
      >
        <Link href={`/projects/${projectId}?issue=${issue.id}`} className="font-medium underline">
          {issue.issueKey} · {issue.title}
        </Link>
        <p className="mt-1 text-muted-foreground">
          {issueTypeLabel(issue.type)} · {issuePriorityLabel(issue.priority)}
          {issue.assigneeName ? ` · ${issue.assigneeName}` : " · Unassigned"}
          {issue.storyPoints != null ? ` · ${issue.storyPoints} pts` : " · Unestimated"}
          {issue.isBlocked ? " · Blocked" : ""}
          {issue.parentId ? " · Follows parent" : ""}
        </p>
      </li>
    );
  }

  return (
    <div className="space-y-4">
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <div className="grid gap-4 xl:grid-cols-3">
        <section className="rounded-2xl border border-border bg-card p-4" {...dropProps(null)}>
          <h2 className="text-sm font-medium">Product backlog</h2>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search backlog"
            aria-label="Search planning backlog"
            className={`${filterControlClassName} mt-3 w-full`}
          />
          <ul className="mt-3 space-y-2">
            {visibleBacklog.length === 0 ? (
              <li className="text-sm text-muted-foreground">No backlog issues.</li>
            ) : (
              visibleBacklog.map(renderIssue)
            )}
          </ul>
        </section>

        <section className="rounded-2xl border border-border bg-card p-4" {...dropProps(sprint.id)}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-medium">Sprint scope</h2>
              <p className="mt-1 text-sm">{sprint.name}</p>
              <p className="text-sm text-muted-foreground">{sprint.goal ?? "No goal"}</p>
              <p className="text-xs text-muted-foreground">
                {sprint.startDate ?? "No start"} → {sprint.endDate ?? "No end"}
              </p>
            </div>
            {canManage && sprint.status === "PLANNED" ? <StartSprintButton sprintId={sprint.id} /> : null}
          </div>
          <p className="mt-3 text-sm">
            {committed} / {sprint.capacityPoints} story points
            {isCapacityExceeded(committed, sprint.capacityPoints) ? " · Over capacity" : ""}
          </p>
          <p className="text-xs text-muted-foreground">{capacityAggregationLabel(capacityAggregation)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Unassigned {unassigned} · Blocked {blocked}
          </p>
          <ul className="mt-3 space-y-2">
            {sprintIssues.length === 0 ? (
              <li className="text-sm text-muted-foreground">Drop backlog issues here.</li>
            ) : (
              sprintIssues.map(renderIssue)
            )}
          </ul>
        </section>

        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="text-sm font-medium">Team capacity</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Hours use working days, holidays, approved leave, and part-time schedules. Story points stay separate from hours.
          </p>
          <ul className="mt-3 space-y-3">
            {people.map((person) => (
              <li key={person.userId} className="rounded-xl border border-border p-3 text-sm">
                <p className="font-medium">{person.name}</p>
                <p className="text-muted-foreground">
                  {person.workingDays} working days · {person.leaveDays} leave days · {person.capacityHours}h
                </p>
                <p className="text-muted-foreground">{person.assignedPoints} assigned story points</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
