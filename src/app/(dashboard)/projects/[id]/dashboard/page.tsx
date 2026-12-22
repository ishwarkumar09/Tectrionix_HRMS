import { Suspense } from "react";
import Link from "next/link";
import { DashboardSaveForm, DeleteDashboardButton } from "@/components/analytics/project-analytics-forms";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiCard } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  listAnalyticsIssues,
  listAnalyticsTimeEntries,
  listDashboardActivity,
  listDashboardMeetings,
  listDashboardMilestones,
  listDashboardReleases,
  listDashboardRisks,
  listProjectDashboards,
} from "@/db/queries/project-analytics";
import { getProjectById, getProjectMembership } from "@/db/queries/projects";
import { getActiveSprint, listSprintIssues } from "@/db/queries/sprints";
import { getProjectOverviewMetrics } from "@/db/queries/work";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { aggregateStoryPoints, remainingStoryPoints } from "@/lib/capacity";
import { getOrganizationTimezone } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";
import {
  DASHBOARD_WIDGET_DEFINITIONS,
  DASHBOARD_WIDGET_LABELS,
  isOverdueIssue,
  parseDashboardWidgets,
} from "@/lib/project-analytics";
import { canViewProject } from "@/lib/project-access";
import { DEFAULT_DASHBOARD_WIDGETS, type DashboardWidget } from "@/lib/project-constants";
import { projectIssueHref } from "@/lib/project-issue-href";
import { riskSeverity } from "@/lib/delivery";

async function DashboardContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dashboard?: string }>;
}) {
  const access = await requirePageAccess(["projects.read", "issues.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to view this dashboard." />
      </section>
    );
  }
  const { id } = await params;
  const query = await searchParams;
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
        <EmptyState title="Project access required" description="Only project members can open dashboards." />
      </section>
    );
  }

  const timezone = await getOrganizationTimezone();
  const today = getLocalWorkDate(new Date(), timezone);
  const now = new Date();
  const inTwoWeeks = new Date(now.getTime() + 14 * 86_400_000);
  const [dashboards, overview, issues, activeSprint, timeEntries, meetings, releases, milestones, risks, activity] =
    await Promise.all([
      listProjectDashboards(project.id, access.user.id),
      getProjectOverviewMetrics(project.id, today),
      listAnalyticsIssues(project.id),
      getActiveSprint(project.id),
      listAnalyticsTimeEntries(project.id),
      listDashboardMeetings(project.id, now, inTwoWeeks),
      listDashboardReleases(project.id),
      listDashboardMilestones(project.id),
      listDashboardRisks(project.id),
      listDashboardActivity(project.id),
    ]);
  const selected = dashboards.find((row) => row.id === query.dashboard) ?? dashboards[0] ?? null;
  const widgets = selected ? parseDashboardWidgets(selected.widgets) : DEFAULT_DASHBOARD_WIDGETS;
  const sprintIssues = activeSprint ? await listSprintIssues(activeSprint.id) : [];
  const remaining = remainingStoryPoints(sprintIssues, project.capacityAggregation);
  const scope = aggregateStoryPoints(sprintIssues, project.capacityAggregation);
  const overdue = issues.filter((issue) =>
    isOverdueIssue({ dueDate: issue.dueDate, statusCategory: issue.statusCategory, today }),
  );
  const workload = new Map<string, { name: string; open: number; points: number }>();
  for (const issue of issues) {
    if (issue.statusCategory === "DONE") {
      continue;
    }
    const key = issue.assigneeId ?? "unassigned";
    const current = workload.get(key) ?? { name: issue.assigneeName ?? "Unassigned", open: 0, points: 0 };
    current.open += 1;
    current.points += issue.storyPoints ?? 0;
    workload.set(key, current);
  }
  const loggedMinutes = timeEntries.reduce((sum, row) => sum + (row.durationMinutes ?? 0), 0);

  function widgetVisible(widget: DashboardWidget) {
    return widgets.includes(widget);
  }

  return (
    <section className="space-y-6">
      <PageHeader
        title={`${project.name} dashboard`}
        description="Widgets use live project records. Story points and logged hours stay separate."
      />
      <ProjectSectionNav projectId={project.id} current="dashboard" />
      {dashboards.length > 0 ? (
        <div className="flex flex-wrap gap-2 text-sm">
          {dashboards.map((dashboard) => (
            <Link
              key={dashboard.id}
              href={`/projects/${project.id}/dashboard?dashboard=${dashboard.id}`}
              className="rounded-full border border-border px-3 py-1"
            >
              {dashboard.name}
            </Link>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Showing the default widget set until you save a dashboard.</p>
      )}
      {selected ? (
        <div className="flex items-center gap-3 text-sm">
          <span>
            {selected.name} · {selected.visibility === "SHARED" ? "Shared" : "Private"}
          </span>
          <DeleteDashboardButton projectId={project.id} dashboardId={selected.id} />
        </div>
      ) : null}

      {widgetVisible("project_summary") ? (
        <div className="space-y-2">
          <h2 className="text-sm font-medium">{DASHBOARD_WIDGET_LABELS.project_summary}</h2>
          <p className="text-sm text-muted-foreground">{DASHBOARD_WIDGET_DEFINITIONS.project_summary}</p>
          <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
            <KpiCard label="Total" value={overview.totalWork} />
            <KpiCard label="Open" value={overview.openWork} />
            <KpiCard label="In progress" value={overview.inProgressWork} />
            <KpiCard label="Done" value={overview.completedWork} />
            <KpiCard label="Blocked" value={overview.blockedWork} />
            <KpiCard label="Overdue" value={overview.overdueWork} />
          </div>
        </div>
      ) : null}

      {widgetVisible("sprint_progress") ? (
        <article className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium">{DASHBOARD_WIDGET_LABELS.sprint_progress}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{DASHBOARD_WIDGET_DEFINITIONS.sprint_progress}</p>
          {activeSprint ? (
            <p className="mt-3 text-sm">
              {activeSprint.name}: committed {activeSprint.committedPoints ?? scope} · completed {scope - remaining} ·
              remaining {remaining}
            </p>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">No active sprint.</p>
          )}
        </article>
      ) : null}

      {widgetVisible("overdue") ? (
        <article className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium">{DASHBOARD_WIDGET_LABELS.overdue}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{DASHBOARD_WIDGET_DEFINITIONS.overdue}</p>
          {overdue.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">No overdue issues.</p>
          ) : (
            <ul className="mt-3 space-y-1 text-sm">
              {overdue.map((issue) => (
                <li key={issue.id}>
                  <Link href={projectIssueHref(project.id, issue.id)} className="underline">
                    {issue.issueKey}
                  </Link>{" "}
                  · {issue.title} · due {issue.dueDate}
                </li>
              ))}
            </ul>
          )}
        </article>
      ) : null}

      {widgetVisible("workload") ? (
        <article className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium">{DASHBOARD_WIDGET_LABELS.workload}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{DASHBOARD_WIDGET_DEFINITIONS.workload}</p>
          <ul className="mt-3 space-y-1 text-sm">
            {[...workload.values()].map((row) => (
              <li key={row.name}>
                {row.name}: {row.open} open issues · {row.points} remaining points
              </li>
            ))}
          </ul>
        </article>
      ) : null}

      {widgetVisible("releases") ? (
        <article className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium">{DASHBOARD_WIDGET_LABELS.releases}</h2>
          {releases.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">No releases yet.</p>
          ) : (
            <ul className="mt-3 space-y-1 text-sm">
              {releases.map((release) => (
                <li key={release.id}>
                  {release.version} · {release.name} · {release.status}
                </li>
              ))}
            </ul>
          )}
        </article>
      ) : null}

      {widgetVisible("milestones") ? (
        <article className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium">{DASHBOARD_WIDGET_LABELS.milestones}</h2>
          {milestones.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">No milestones yet.</p>
          ) : (
            <ul className="mt-3 space-y-1 text-sm">
              {milestones.map((milestone) => (
                <li key={milestone.id}>
                  {milestone.name} · {milestone.status}
                  {milestone.dueDate ? ` · ${milestone.dueDate}` : ""}
                </li>
              ))}
            </ul>
          )}
        </article>
      ) : null}

      {widgetVisible("risks") ? (
        <article className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium">{DASHBOARD_WIDGET_LABELS.risks}</h2>
          {risks.filter((risk) => risk.status === "OPEN").length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">No open risks.</p>
          ) : (
            <ul className="mt-3 space-y-1 text-sm">
              {risks
                .filter((risk) => risk.status === "OPEN")
                .map((risk) => (
                  <li key={risk.id}>
                    {risk.title} · {riskSeverity(risk.probability, risk.impact)}
                  </li>
                ))}
            </ul>
          )}
        </article>
      ) : null}

      {widgetVisible("meetings") ? (
        <article className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium">{DASHBOARD_WIDGET_LABELS.meetings}</h2>
          {meetings.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">No meetings in the next 14 days.</p>
          ) : (
            <ul className="mt-3 space-y-1 text-sm">
              {meetings.map((meeting) => (
                <li key={meeting.id}>
                  {meeting.title} · {meeting.startsAt.toISOString()}
                </li>
              ))}
            </ul>
          )}
        </article>
      ) : null}

      {widgetVisible("time_tracking") ? (
        <article className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium">{DASHBOARD_WIDGET_LABELS.time_tracking}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{DASHBOARD_WIDGET_DEFINITIONS.time_tracking}</p>
          <p className="mt-3 text-sm">{loggedMinutes} completed minutes logged.</p>
        </article>
      ) : null}

      {widgetVisible("activity") ? (
        <article className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium">{DASHBOARD_WIDGET_LABELS.activity}</h2>
          {activity.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">No recent activity.</p>
          ) : (
            <ul className="mt-3 space-y-1 text-sm">
              {activity.map((row) => (
                <li key={row.id}>
                  {row.actorName ?? "System"} · {row.action}
                  {row.issueKey ? ` · ${row.issueKey}` : ""}
                </li>
              ))}
            </ul>
          )}
        </article>
      ) : null}

      <DashboardSaveForm projectId={project.id} />
    </section>
  );
}

export default function ProjectDashboardPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ dashboard?: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DashboardContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
