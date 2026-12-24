import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate } from "@/lib/format";
import { issuePriorityLabel, issueTypeLabel } from "@/lib/status-labels";
import { formatHours, type WorkloadIssue, type WorkloadSummary } from "@/lib/workload";

function IssueList({
  issues,
  dateFormat,
  emptyTitle,
  emptyDescription,
}: {
  issues: WorkloadIssue[];
  dateFormat: string;
  emptyTitle: string;
  emptyDescription: string;
}) {
  if (issues.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <ul className="space-y-2">
      {issues.map((issue) => (
        <li
          key={issue.id}
          className="rounded-xl border border-border bg-background px-3 py-2"
        >
          <Link
            href={`/projects/${issue.projectId}?issue=${issue.id}`}
            className="font-medium underline"
          >
            {issue.issueKey} · {issue.title}
          </Link>
          <p className="mt-1 text-xs text-muted-foreground">
            {issue.projectName} · {issueTypeLabel(issue.type)} · {issue.statusName}
            {issue.sprintName ? ` · ${issue.sprintName}` : " · Backlog"}
            {issue.dueDate ? ` · Due ${formatDate(issue.dueDate, dateFormat)}` : ""}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge>{issuePriorityLabel(issue.priority)}</Badge>
            {issue.isBlocked ? <Badge tone="danger">Blocked</Badge> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function PersonalWorkloadDashboard({
  name,
  summary,
  dateFormat,
}: {
  name: string;
  summary: WorkloadSummary;
  dateFormat: string;
}) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-2xl border border-border bg-card p-5">
          <p className="text-sm font-medium text-muted">Daily tasks</p>
          <p className="mt-2 text-2xl font-semibold">{summary.dailyTasks.length}</p>
          <p className="mt-1 text-xs text-muted-foreground">In progress, due today, or in an active sprint</p>
        </article>
        <article className="rounded-2xl border border-border bg-card p-5">
          <p className="text-sm font-medium text-muted">Backlog</p>
          <p className="mt-2 text-2xl font-semibold">{summary.backlog.length}</p>
          <p className="mt-1 text-xs text-muted-foreground">Assigned work not in a sprint</p>
        </article>
        <article className="rounded-2xl border border-border bg-card p-5">
          <p className="text-sm font-medium text-muted">Free time today</p>
          <p className="mt-2 text-2xl font-semibold">{formatHours(summary.freeHours)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {formatHours(summary.allocatedHours)} planned of {formatHours(summary.capacityHours)}
          </p>
        </article>
        <article className="rounded-2xl border border-border bg-card p-5">
          <p className="text-sm font-medium text-muted">Open assigned</p>
          <p className="mt-2 text-2xl font-semibold">{summary.openIssues.length}</p>
          <p className="mt-1 text-xs text-muted-foreground">{name}</p>
        </article>
      </div>
      {summary.overbookedHours > 0 ? (
        <p className="rounded-2xl border border-danger/30 bg-danger-bg px-4 py-3 text-sm text-danger">
          Today is overbooked by {formatHours(summary.overbookedHours)}.
        </p>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-2">
        <article className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium text-muted">Today&apos;s tasks</h2>
          <IssueList
            issues={summary.dailyTasks}
            dateFormat={dateFormat}
            emptyTitle="No daily tasks"
            emptyDescription="In-progress, due, and active-sprint issues will appear here."
          />
        </article>
        <article className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium text-muted">Your backlog</h2>
          <IssueList
            issues={summary.backlog}
            dateFormat={dateFormat}
            emptyTitle="Backlog is empty"
            emptyDescription="Assigned issues that are not in a sprint will appear here."
          />
        </article>
      </div>
    </div>
  );
}

export function TeamWorkloadDashboard({
  rows,
  dateFormat,
}: {
  rows: Array<{
    userId: string;
    name: string;
    employeeCode: string | null;
    employmentStatus: string | null;
    summary: WorkloadSummary;
  }>;
  dateFormat: string;
}) {
  const dailyCount = rows.reduce((total, row) => total + row.summary.dailyTasks.length, 0);
  const backlogCount = rows.reduce((total, row) => total + row.summary.backlog.length, 0);
  const freeHours = rows.reduce((total, row) => total + row.summary.freeHours, 0);
  const busyCount = rows.filter((row) => row.summary.overbookedHours > 0).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-2xl border border-border bg-card p-5">
          <p className="text-sm font-medium text-muted">Members</p>
          <p className="mt-2 text-2xl font-semibold">{rows.length}</p>
        </article>
        <article className="rounded-2xl border border-border bg-card p-5">
          <p className="text-sm font-medium text-muted">Daily tasks</p>
          <p className="mt-2 text-2xl font-semibold">{dailyCount}</p>
        </article>
        <article className="rounded-2xl border border-border bg-card p-5">
          <p className="text-sm font-medium text-muted">Assigned backlog</p>
          <p className="mt-2 text-2xl font-semibold">{backlogCount}</p>
        </article>
        <article className="rounded-2xl border border-border bg-card p-5">
          <p className="text-sm font-medium text-muted">Team free time</p>
          <p className="mt-2 text-2xl font-semibold">{formatHours(freeHours)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {busyCount} {busyCount === 1 ? "person is" : "people are"} overbooked
          </p>
        </article>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-border bg-hover">
            <tr>
              <th className="px-3 py-2">Member</th>
              <th className="px-3 py-2">Daily tasks</th>
              <th className="px-3 py-2">Backlog</th>
              <th className="px-3 py-2">Free time</th>
              <th className="px-3 py-2">Open work</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.userId} className="border-b border-border">
                <td className="px-3 py-2">
                  <a href={`#member-${row.userId}`} className="font-medium underline">
                    {row.name}
                  </a>
                  <p className="text-xs text-muted-foreground">
                    {row.employeeCode ?? "No code"}
                    {row.employmentStatus === "ON_LEAVE" ? " · On leave" : ""}
                  </p>
                </td>
                <td className="px-3 py-2">{row.summary.dailyTasks.length}</td>
                <td className="px-3 py-2">{row.summary.backlog.length}</td>
                <td className="px-3 py-2">
                  {formatHours(row.summary.freeHours)}
                  {row.summary.overbookedHours > 0
                    ? ` · over by ${formatHours(row.summary.overbookedHours)}`
                    : ""}
                </td>
                <td className="px-3 py-2">{row.summary.openIssues.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-4">
        {rows.map((row) => (
          <article
            key={row.userId}
            id={`member-${row.userId}`}
            className="space-y-4 rounded-2xl border border-border bg-card p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">{row.name}</h2>
                <p className="text-sm text-muted-foreground">
                  {row.summary.dailyTasks.length}{" "}
                  {row.summary.dailyTasks.length === 1 ? "daily task" : "daily tasks"} ·{" "}
                  {row.summary.backlog.length} backlog ·{" "}
                  {formatHours(row.summary.freeHours)} free today
                </p>
              </div>
              {row.summary.overbookedHours > 0 ? (
                <Badge tone="danger">Overbooked {formatHours(row.summary.overbookedHours)}</Badge>
              ) : (
                <Badge>{formatHours(row.summary.freeHours)} free</Badge>
              )}
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-3">
                <h3 className="text-sm font-medium text-muted">Daily tasks</h3>
                <IssueList
                  issues={row.summary.dailyTasks}
                  dateFormat={dateFormat}
                  emptyTitle="No daily tasks"
                  emptyDescription="This member has no in-progress, due, or active-sprint work today."
                />
              </div>
              <div className="space-y-3">
                <h3 className="text-sm font-medium text-muted">Backlog</h3>
                <IssueList
                  issues={row.summary.backlog}
                  dateFormat={dateFormat}
                  emptyTitle="No backlog"
                  emptyDescription="This member has no assigned unsprinted issues."
                />
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
