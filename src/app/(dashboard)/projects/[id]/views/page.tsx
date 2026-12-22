import { Suspense } from "react";
import Link from "next/link";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { DeleteSavedViewButton, SavedViewForm } from "@/components/views/saved-view-form";
import { TimelineBoard } from "@/components/views/timeline-board";
import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { getProjectById, getProjectMembership, listProjectMembers, listWorkflowStatuses } from "@/db/queries/projects";
import {
  listApprovedLeaveForUsers,
  listOrganizationHolidays,
  listProjectSprints,
} from "@/db/queries/sprints";
import { listProjectMeetings } from "@/db/queries/meetings";
import { listProjectMilestones, listProjectReleases } from "@/db/queries/delivery";
import {
  listLoggedMinutesByAssignee,
  listLoggedMinutesByIssue,
  listProjectIssueLinks,
  listSavedViews,
  listWorkViewIssues,
} from "@/db/queries/views";
import { countLeaveDays, memberCapacityHours, workingDates } from "@/lib/capacity";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { meetingDateKey } from "@/lib/meeting-time";
import { getOrganizationTimezone } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";
import { canUpdateIssue, canViewProject } from "@/lib/project-access";
import { WORK_VIEW_TYPES } from "@/lib/project-constants";
import { projectIssueHref } from "@/lib/project-issue-href";
import {
  computeCriticalPath,
  dateConflictWarnings,
  detectDependencyCycles,
  schedulingEdges,
  rollupParentWindows,
  timelineRange,
} from "@/lib/schedule";
import { issuePriorityLabel, issueTypeLabel } from "@/lib/status-labels";
import { applyWorkViewFilters, paginateRows, parseWorkViewSearchParams, workViewHref } from "@/lib/work-views";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const VIEW_LABELS: Record<(typeof WORK_VIEW_TYPES)[number], string> = {
  list: "List",
  board: "Board",
  backlog: "Backlog",
  timeline: "Timeline",
  gantt: "Gantt",
  calendar: "Calendar",
  roadmap: "Roadmap",
  workload: "Workload",
  dependencies: "Dependencies",
};

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function monthDays(anchor: string) {
  const [year, month] = anchor.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1, 1));
  const days: string[] = [];
  while (first.getUTCMonth() === month - 1) {
    days.push(first.toISOString().slice(0, 10));
    first.setUTCDate(first.getUTCDate() + 1);
  }
  return days;
}

async function ViewsContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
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
        <EmptyState title="Project access required" description="Only project members can open project views." />
      </section>
    );
  }

  const raw = await searchParams;
  const filters = parseWorkViewSearchParams(raw);
  const timezone = await getOrganizationTimezone();
  const today = filters.date || getLocalWorkDate(new Date(), timezone);
  const [allIssues, statuses, members, sprints, links, saved, loggedByIssue, loggedByAssignee, meetings, milestones, releases] = await Promise.all([
    listWorkViewIssues(project.id),
    listWorkflowStatuses(project.id),
    listProjectMembers(project.id),
    listProjectSprints(project.id),
    listProjectIssueLinks(project.id),
    listSavedViews(project.id, access.user.id),
    listLoggedMinutesByIssue(project.id),
    listLoggedMinutesByAssignee(project.id),
    listProjectMeetings(project.id),
    listProjectMilestones(project.id),
    listProjectReleases(project.id),
  ]);
  const issues = applyWorkViewFilters(allIssues, filters);
  const paged = paginateRows(issues, filters.page, 50);
  const edges = schedulingEdges(links);
  const cycles = detectDependencyCycles(edges);
  const warnings = dateConflictWarnings(allIssues, edges);
  const critical = computeCriticalPath(allIssues, links);
  const rollups = rollupParentWindows(allIssues);
  const range = timelineRange(allIssues, today, today);
  const canEdit = issues.some((issue) =>
    canUpdateIssue(access.user, membership?.role ?? null, {
      assigneeId: issue.assigneeId,
      reporterId: issue.reporterId,
    }),
  );
  const queryConfig = {
    q: filters.q,
    assigneeId: filters.assigneeId,
    priority: filters.priority,
    type: filters.type,
    statusId: filters.statusId,
    sprintId: filters.sprintId,
    blocked: filters.blocked,
  };
  const exportHref = `/api/projects/${project.id}/views/export?${new URLSearchParams(
    Object.entries(raw).flatMap(([key, value]) => {
      const first = firstValue(value);
      return first ? [[key, first]] : [];
    }),
  ).toString()}`;

  const horizonStart = sprints.find((sprint) => sprint.status === "ACTIVE")?.startDate ?? today;
  const horizonEnd = sprints.find((sprint) => sprint.status === "ACTIVE")?.endDate ?? today;
  const holidays = (await listOrganizationHolidays(horizonStart, horizonEnd)).map((row) => row.holidayDate);
  const leave = await listApprovedLeaveForUsers(
    members.map((member) => member.userId),
    horizonStart,
    horizonEnd,
  );
  const working = workingDates({ startDate: horizonStart, endDate: horizonEnd, holidays });

  const calendarDays =
    filters.calendar === "day"
      ? [today]
      : filters.calendar === "week"
        ? Array.from({ length: 7 }, (_, index) => {
            const date = new Date(`${today}T00:00:00Z`);
            date.setUTCDate(date.getUTCDate() + index);
            return date.toISOString().slice(0, 10);
          })
        : monthDays(today);

  const calendarEvents = [
    ...issues.flatMap((issue) => {
      const events = [];
      if (issue.startDate) events.push({ date: issue.startDate, label: `${issue.issueKey} starts`, href: projectIssueHref(project.id, issue.id) });
      if (issue.dueDate) events.push({ date: issue.dueDate, label: `${issue.issueKey} due`, href: projectIssueHref(project.id, issue.id) });
      return events;
    }),
    ...sprints.flatMap((sprint) => {
      const events = [];
      if (sprint.startDate) events.push({ date: sprint.startDate, label: `${sprint.name} starts`, href: `/projects/${project.id}/backlog` });
      if (sprint.endDate) events.push({ date: sprint.endDate, label: `${sprint.name} ends`, href: `/projects/${project.id}/backlog` });
      return events;
    }),
    ...meetings
      .filter((meeting) => meeting.status !== "CANCELLED")
      .map((meeting) => ({
        date: meetingDateKey(meeting.startsAt, meeting.timezone),
        label: meeting.title,
        href: `/projects/${project.id}/meetings/${meeting.id}`,
      })),
    ...milestones
      .filter((milestone) => milestone.dueDate)
      .map((milestone) => ({
        date: milestone.dueDate as string,
        label: `Milestone · ${milestone.name}`,
        href: `/projects/${project.id}/delivery`,
      })),
    ...releases
      .filter((release) => release.releaseDate)
      .map((release) => ({
        date: release.releaseDate as string,
        label: `Release · ${release.version}`,
        href: `/projects/${project.id}/releases/${release.id}`,
      })),
  ];

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow={project.key}
        title={`${project.name} views`}
        description="Switch views without losing search, filters, or project context."
        actions={
          <Link href={exportHref} className={buttonClassName({ variant: "secondary" })}>
            Export CSV
          </Link>
        }
      />
      <ProjectSectionNav projectId={project.id} current="views" />

      <div className="flex flex-wrap gap-2">
        {WORK_VIEW_TYPES.map((view) => (
          <Link
            key={view}
            href={workViewHref(project.id, { ...filters, view, page: 1 })}
            className={buttonClassName({ variant: filters.view === view ? "primary" : "secondary", size: "sm" })}
          >
            {VIEW_LABELS[view]}
          </Link>
        ))}
        <Link href="/projects/roadmap" className={buttonClassName({ variant: "secondary", size: "sm" })}>
          Cross-project roadmap
        </Link>
      </div>

      <form className="space-y-3">
        <input type="hidden" name="view" value={filters.view} />
        <FilterBar>
          <input name="q" defaultValue={filters.q} placeholder="Search key or title" className={filterControlClassName} />
          <select name="assigneeId" defaultValue={filters.assigneeId} className={filterControlClassName}>
            <option value="">All assignees</option>
            {members.map((member) => (
              <option key={member.userId} value={member.userId}>
                {member.name}
              </option>
            ))}
          </select>
          <select name="statusId" defaultValue={filters.statusId} className={filterControlClassName}>
            <option value="">All statuses</option>
            {statuses.map((status) => (
              <option key={status.id} value={status.id}>
                {status.name}
              </option>
            ))}
          </select>
          <select name="sprintId" defaultValue={filters.sprintId} className={filterControlClassName}>
            <option value="">All sprints</option>
            <option value="none">Backlog</option>
            {sprints.map((sprint) => (
              <option key={sprint.id} value={sprint.id}>
                {sprint.name}
              </option>
            ))}
          </select>
          <select name="blocked" defaultValue={filters.blocked} className={filterControlClassName}>
            <option value="">Blocked: any</option>
            <option value="true">Blocked</option>
            <option value="false">Not blocked</option>
          </select>
          {(filters.view === "timeline" || filters.view === "gantt" || filters.view === "roadmap") && (
            <select name="scale" defaultValue={filters.scale} className={filterControlClassName}>
              <option value="day">Day</option>
              <option value="week">Week</option>
              <option value="month">Month</option>
              <option value="quarter">Quarter</option>
              <option value="year">Year</option>
            </select>
          )}
          {filters.view === "calendar" && (
            <>
              <select name="calendar" defaultValue={filters.calendar} className={filterControlClassName}>
                <option value="month">Month</option>
                <option value="week">Week</option>
                <option value="day">Day</option>
                <option value="agenda">Agenda</option>
              </select>
              <input type="date" name="date" defaultValue={today} className={filterControlClassName} />
            </>
          )}
          <button type="submit" className={buttonClassName({ variant: "secondary" })}>
            Apply filters
          </button>
        </FilterBar>
      </form>

      <SavedViewForm projectId={project.id} viewType={filters.view} queryConfig={queryConfig} columns={filters.columns} />
      {saved.length > 0 ? (
        <ul className="flex flex-wrap gap-2 text-sm">
          {saved.map((view) => (
            <li key={view.id} className="flex items-center gap-2 rounded-lg border border-border px-3 py-1">
              <Link
                href={workViewHref(project.id, {
                  ...filters,
                  view: view.viewType as (typeof WORK_VIEW_TYPES)[number],
                  ...(view.queryConfig ?? {}),
                })}
              >
                {view.name}
              </Link>
              <DeleteSavedViewButton projectId={project.id} viewId={view.id} />
            </li>
          ))}
        </ul>
      ) : null}

      {filters.view === "list" ? (
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-border bg-hover">
              <tr>
                {filters.columns.includes("key") ? <th className="px-3 py-2">Key</th> : null}
                {filters.columns.includes("summary") ? <th className="px-3 py-2">Summary</th> : null}
                {filters.columns.includes("type") ? <th className="px-3 py-2">Type</th> : null}
                {filters.columns.includes("status") ? <th className="px-3 py-2">Status</th> : null}
                {filters.columns.includes("priority") ? <th className="px-3 py-2">Priority</th> : null}
                {filters.columns.includes("assignee") ? <th className="px-3 py-2">Assignee</th> : null}
                {filters.columns.includes("reporter") ? <th className="px-3 py-2">Reporter</th> : null}
                {filters.columns.includes("parent") ? <th className="px-3 py-2">Parent</th> : null}
                {filters.columns.includes("sprint") ? <th className="px-3 py-2">Sprint</th> : null}
                {filters.columns.includes("storyPoints") ? <th className="px-3 py-2">Points</th> : null}
                {filters.columns.includes("startDate") ? <th className="px-3 py-2">Start</th> : null}
                {filters.columns.includes("dueDate") ? <th className="px-3 py-2">Due</th> : null}
                {filters.columns.includes("updatedAt") ? <th className="px-3 py-2">Updated</th> : null}
              </tr>
            </thead>
            <tbody>
              {paged.rows.map((issue) => (
                <tr key={issue.id} className="border-b border-border">
                  {filters.columns.includes("key") ? (
                    <td className="px-3 py-2">
                      <Link href={projectIssueHref(project.id, issue.id)} className="underline">
                        {issue.issueKey}
                      </Link>
                    </td>
                  ) : null}
                  {filters.columns.includes("summary") ? <td className="px-3 py-2">{issue.title}</td> : null}
                  {filters.columns.includes("type") ? <td className="px-3 py-2">{issueTypeLabel(issue.type)}</td> : null}
                  {filters.columns.includes("status") ? <td className="px-3 py-2">{issue.statusName}</td> : null}
                  {filters.columns.includes("priority") ? <td className="px-3 py-2">{issuePriorityLabel(issue.priority)}</td> : null}
                  {filters.columns.includes("assignee") ? <td className="px-3 py-2">{issue.assigneeName ?? "Unassigned"}</td> : null}
                  {filters.columns.includes("reporter") ? <td className="px-3 py-2">{issue.reporterName ?? "—"}</td> : null}
                  {filters.columns.includes("parent") ? <td className="px-3 py-2">{issue.parentKey ?? "—"}</td> : null}
                  {filters.columns.includes("sprint") ? <td className="px-3 py-2">{issue.sprintName ?? "Backlog"}</td> : null}
                  {filters.columns.includes("storyPoints") ? <td className="px-3 py-2">{issue.storyPoints ?? "—"}</td> : null}
                  {filters.columns.includes("startDate") ? <td className="px-3 py-2">{issue.startDate ?? "—"}</td> : null}
                  {filters.columns.includes("dueDate") ? <td className="px-3 py-2">{issue.dueDate ?? "—"}</td> : null}
                  {filters.columns.includes("updatedAt") ? (
                    <td className="px-3 py-2">{issue.updatedAt.toISOString().slice(0, 10)}</td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
          {paged.rows.length === 0 ? (
            <div className="p-6">
              <EmptyState title="No work items" description="No issues match the current filters." />
            </div>
          ) : null}
          <div className="flex items-center justify-between px-3 py-2 text-sm">
            <span>
              Page {paged.page} of {paged.totalPages} · {paged.total} items
            </span>
            <div className="flex gap-2">
              {paged.page > 1 ? (
                <Link href={workViewHref(project.id, { ...filters, page: paged.page - 1 })}>Previous</Link>
              ) : null}
              {paged.page < paged.totalPages ? (
                <Link href={workViewHref(project.id, { ...filters, page: paged.page + 1 })}>Next</Link>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {filters.view === "timeline" || filters.view === "gantt" ? (
        <div className="space-y-4">
          {filters.view === "gantt" ? (
            <article className="rounded-2xl border border-border bg-card p-4 text-sm">
              <h2 className="font-medium">Critical path</h2>
              <p className="mt-1 text-muted-foreground">{critical.documentedLogic}</p>
              {critical.cycles.length > 0 ? (
                <p className="mt-2">A dependency cycle is present, so no critical path is shown.</p>
              ) : (
                <p className="mt-2">
                  Duration {critical.projectDurationDays} days. Path: {critical.path.join(" → ") || "No scheduled dependent chain"}
                </p>
              )}
              <p className="mt-2 text-muted-foreground">
                Baseline versus current schedule is unavailable until baseline dates are stored. Current planned dates are shown.
              </p>
            </article>
          ) : null}
          <TimelineBoard
            issues={issues.map((issue) => ({
              ...issue,
              startDate: rollups.get(issue.id)?.startDate ?? issue.startDate,
              dueDate: rollups.get(issue.id)?.dueDate ?? issue.dueDate,
            }))}
            rangeStart={range.startDate}
            rangeEnd={range.endDate}
            canEdit={canEdit}
          />
        </div>
      ) : null}

      {filters.view === "calendar" ? (
        <div className="space-y-3">
          {filters.calendar === "agenda" ? (
            <ul className="space-y-2 text-sm">
              {calendarEvents
                .filter((event) => event.date >= today)
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((event) => (
                  <li key={`${event.date}-${event.label}`}>
                    {event.date} · <Link href={event.href}>{event.label}</Link>
                  </li>
                ))}
            </ul>
          ) : (
            <div className="grid gap-2 md:grid-cols-7">
              {calendarDays.map((day) => (
                <article key={day} className="min-h-24 rounded-xl border border-border p-2">
                  <p className="text-xs font-medium">{day}</p>
                  <ul className="mt-1 space-y-1 text-xs">
                    {calendarEvents
                      .filter((event) => event.date === day)
                      .map((event) => (
                        <li key={event.label}>
                          <Link href={event.href}>{event.label}</Link>
                        </li>
                      ))}
                  </ul>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {filters.view === "roadmap" ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Project roadmap uses epics, milestones, and scheduled work. Cross-project initiatives are on the organization roadmap.
          </p>
          <TimelineBoard
            issues={issues
              .filter((issue) => issue.type === "EPIC" || issue.type === "MILESTONE")
              .map((issue) => ({
                ...issue,
                startDate: rollups.get(issue.id)?.startDate ?? issue.startDate,
                dueDate: rollups.get(issue.id)?.dueDate ?? issue.dueDate,
              }))}
            rangeStart={range.startDate}
            rangeEnd={range.endDate}
            canEdit={canEdit}
          />
        </div>
      ) : null}

      {filters.view === "workload" ? (
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-border bg-hover">
              <tr>
                <th className="px-3 py-2">Member</th>
                <th className="px-3 py-2">Open issues</th>
                <th className="px-3 py-2">Story points</th>
                <th className="px-3 py-2">Estimate hours</th>
                <th className="px-3 py-2">Logged hours</th>
                <th className="px-3 py-2">Capacity hours</th>
                <th className="px-3 py-2">Leave days</th>
                <th className="px-3 py-2">Overdue</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => {
                const assigned = issues.filter((issue) => issue.assigneeId === member.userId);
                const open = assigned.filter((issue) => issue.statusCategory !== "DONE");
                const leaveDays = countLeaveDays({
                  workingDates: working,
                  leaveRanges: leave.filter((row) => row.userId === member.userId),
                });
                const capacity = memberCapacityHours({
                  workingDayCount: working.length,
                  leaveDays,
                  dailyHours: project.dailyHours,
                });
                return (
                  <tr key={member.userId} className="border-b border-border">
                    <td className="px-3 py-2">{member.name}</td>
                    <td className="px-3 py-2">{open.length}</td>
                    <td className="px-3 py-2">{open.reduce((sum, issue) => sum + (issue.storyPoints ?? 0), 0)}</td>
                    <td className="px-3 py-2">
                      {(open.reduce((sum, issue) => sum + (issue.remainingEstimateMinutes ?? issue.estimateMinutes ?? 0), 0) / 60).toFixed(1)}
                    </td>
                    <td className="px-3 py-2">{((loggedByAssignee.get(member.userId) ?? 0) / 60).toFixed(1)}</td>
                    <td className="px-3 py-2">{capacity}</td>
                    <td className="px-3 py-2">{leaveDays}</td>
                    <td className="px-3 py-2">
                      {open.filter((issue) => issue.dueDate && issue.dueDate < today).length}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="px-3 py-2 text-xs text-muted-foreground">
            Story points and hours stay separate. Logged hours are not a productivity score. Capacity uses {horizonStart} → {horizonEnd}.
          </p>
        </div>
      ) : null}

      {filters.view === "dependencies" ? (
        <div className="space-y-4">
          {cycles.length > 0 ? <p className="text-sm">Circular dependencies: {cycles.map((cycle) => cycle.join(" → ")).join("; ")}</p> : null}
          {warnings.length > 0 ? (
            <ul className="space-y-1 text-sm">
              {warnings.map((warning) => (
                <li key={`${warning.predecessorId}-${warning.successorId}`}>{warning.message}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No finish-to-start date conflicts in the current schedule.</p>
          )}
          <ul className="space-y-2 text-sm">
            {links.map((link) => {
              const source = allIssues.find((issue) => issue.id === link.sourceIssueId);
              const target = allIssues.find((issue) => issue.id === link.targetIssueId);
              return (
                <li key={link.id} className="rounded-xl border border-border px-3 py-2">
                  {source?.issueKey ?? "Unknown"} {link.linkType} {target?.issueKey ?? "Unknown"}
                  {source?.isBlocked || target?.isBlocked ? <Badge>Blocked</Badge> : null}
                </li>
              );
            })}
          </ul>
          {links.length === 0 ? <EmptyState title="No dependencies" description="Named issue links will appear here." /> : null}
        </div>
      ) : null}

      {warnings.length > 0 && (filters.view === "timeline" || filters.view === "gantt") ? (
        <ul className="space-y-1 text-sm">
          {warnings.map((warning) => (
            <li key={`warn-${warning.predecessorId}-${warning.successorId}`}>{warning.message}</li>
          ))}
        </ul>
      ) : null}

      <p className="text-xs text-muted-foreground">
        Logged issue minutes are available per item in the issue drawer. This page uses {loggedByIssue.size} issues with completed work logs.
      </p>
    </section>
  );
}

export default function ProjectViewsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ViewsContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
