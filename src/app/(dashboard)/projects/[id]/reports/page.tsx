import { Suspense } from "react";
import Link from "next/link";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { buttonClassName } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiCard } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { getProjectById, getProjectMembership } from "@/db/queries/projects";
import {
  getActiveSprint,
  listCompletedSprints,
  listProjectPlanningIssues,
  listSprintCommitment,
  listSprintDailySnapshots,
  listSprintHistory,
  listSprintIssues,
  listSprintScopeChanges,
} from "@/db/queries/sprints";
import { aggregateStoryPoints, capacityAggregationLabel, remainingStoryPoints } from "@/lib/capacity";
import { requirePageAccess } from "@/lib/page-access";
import { canViewProject } from "@/lib/project-access";
import { splitSprintIssues } from "@/lib/sprint-planning";

async function ReportsContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["projects.read", "issues.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to view this project." />
      </section>
    );
  }

  const { id } = await params;
  const project = await getProjectById(id);
  if (!project || project.archivedAt) {
    return (
      <section className="space-y-6">
        <PageHeader title="Project not found" />
        <EmptyState title="No project" description="This project does not exist or has been archived." />
      </section>
    );
  }

  const membership = await getProjectMembership(project.id, access.user.id);
  if (!canViewProject(access.user, membership?.role ?? null)) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Project access required" description="Only project members can open project reports." />
      </section>
    );
  }

  const [activeSprint, completedSprints, allIssues] = await Promise.all([
    getActiveSprint(project.id),
    listCompletedSprints(project.id),
    listProjectPlanningIssues(project.id),
  ]);
  const activeIssues = activeSprint ? await listSprintIssues(activeSprint.id) : [];
  const commitment = activeSprint ? await listSprintCommitment(activeSprint.id) : [];
  const scopeChanges = activeSprint ? await listSprintScopeChanges(activeSprint.id) : [];
  const daily = activeSprint ? await listSprintDailySnapshots(activeSprint.id) : [];
  const split = splitSprintIssues(activeIssues);
  const currentScope = aggregateStoryPoints(activeIssues, project.capacityAggregation);
  const remaining = remainingStoryPoints(activeIssues, project.capacityAggregation);
  const completedPoints = currentScope - remaining;
  const committedPoints = activeSprint?.committedPoints ?? aggregateStoryPoints(commitment, project.capacityAggregation);
  const velocity = completedSprints.map((sprint) => ({
    id: sprint.id,
    name: sprint.name,
    committed: sprint.committedPoints ?? 0,
    completed: sprint.completedPoints ?? 0,
  }));
  const blocked = allIssues.filter((issue) => issue.isBlocked).length;
  const unassigned = allIssues.filter((issue) => !issue.assigneeName).length;
  const history = await Promise.all(
    completedSprints.map(async (sprint) => ({
      sprint,
      rows: await listSprintHistory(sprint.id),
    })),
  );

  return (
    <section className="space-y-6">
      <PageHeader
        title={`${project.name} reports`}
        description={`${project.key} · Scrum metrics from live sprint data.`}
        actions={
          <Link href={`/projects/${project.id}/board`} className={buttonClassName({ variant: "secondary" })}>
            Open board
          </Link>
        }
      />
      <ProjectSectionNav projectId={project.id} current="reports" />
      <p className="text-sm text-muted-foreground">{capacityAggregationLabel(project.capacityAggregation)}</p>
      <div className="grid gap-4 md:grid-cols-4">
        <KpiCard label="Current scope" value={currentScope} description="Story points currently in the active sprint." />
        <KpiCard label="Completed points" value={completedPoints} description="Story points in Done for the active sprint." />
        <KpiCard label="Remaining points" value={remaining} description="Story points not yet Done in the active sprint." />
        <KpiCard
          label="Commitment vs scope"
          value={`${committedPoints} → ${currentScope}`}
          description="Original start commitment compared with current sprint scope."
        />
      </div>

      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium">Sprint burndown</h2>
        {daily.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Daily snapshots appear after a sprint starts and work moves on the board.
          </p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {daily.map((row) => (
              <li key={row.id}>
                {row.snapshotDate}: remaining {row.remainingPoints} · completed {row.completedPoints} · scope{" "}
                {row.scopePoints}
              </li>
            ))}
          </ul>
        )}
      </article>

      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium">Sprint burnup</h2>
        <p className="mt-3 text-sm">
          Completed {completedPoints} of {currentScope} current scope points. Original commitment {committedPoints}.
        </p>
      </article>

      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium">Velocity</h2>
        {velocity.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">Complete a sprint to record velocity.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {velocity.map((row) => (
              <li key={row.id}>
                {row.name}: committed {row.committed} · completed {row.completed}
              </li>
            ))}
          </ul>
        )}
      </article>

      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium">Scope changes</h2>
        {scopeChanges.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No scope changes recorded for the active sprint.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {scopeChanges.map((row) => (
              <li key={row.id}>
                {row.issueKey} · {row.changeType}
                {row.reason ? ` · ${row.reason}` : ""}
              </li>
            ))}
          </ul>
        )}
      </article>

      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium">Commitment snapshot</h2>
        {commitment.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            This sprint started before commitment snapshots were recorded, or no sprint is active.
          </p>
        ) : (
          <ul className="mt-3 space-y-1 text-sm">
            {commitment.map((row) => (
              <li key={row.id}>
                {row.issueKey} · {row.title}
                {row.storyPoints != null ? ` · ${row.storyPoints} pts` : ""}
              </li>
            ))}
          </ul>
        )}
      </article>

      <div className="grid gap-4 md:grid-cols-2">
        <KpiCard label="Blocked work" value={blocked} description="Issues currently marked blocked." />
        <KpiCard label="Unassigned work" value={unassigned} description="Issues without a primary assignee." />
      </div>

      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium">Active sprint split</h2>
        <p className="mt-3 text-sm">
          Completed issues {split.completed.length} · Incomplete issues {split.unfinished.length}
        </p>
      </article>

      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium">Completed sprint history</h2>
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No completed sprints yet.</p>
        ) : (
          <ul className="mt-3 space-y-3 text-sm">
            {history.map(({ sprint, rows }) => (
              <li key={sprint.id}>
                <p className="font-medium">{sprint.name}</p>
                <p className="text-muted-foreground">
                  {rows.filter((row) => row.wasCompleted).length} completed ·{" "}
                  {rows.filter((row) => !row.wasCompleted).length} unfinished
                </p>
              </li>
            ))}
          </ul>
        )}
      </article>
    </section>
  );
}

export default function ProjectReportsPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReportsContent params={params} />
    </Suspense>
  );
}
