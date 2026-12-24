import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate } from "@/lib/format";
import {
  formatHours,
  planPeriodLabel,
  weekdayLabel,
  type MemberPlan,
  type PlanView,
} from "@/lib/plan";
import { issuePriorityLabel } from "@/lib/status-labels";
import type { WorkloadIssue } from "@/lib/workload";

function PlanIssue({
  issue,
  dateFormat,
}: {
  issue: WorkloadIssue;
  dateFormat: string;
}) {
  return (
    <li className="rounded-lg border border-border bg-background px-2 py-1.5">
      <Link
        href={`/projects/${issue.projectId}?issue=${issue.id}`}
        className="text-xs font-medium underline"
      >
        {issue.issueKey} · {issue.title}
      </Link>
      <p className="mt-1 text-[11px] text-muted-foreground">
        {issue.projectName} · {issue.statusName}
        {issue.dueDate ? ` · Due ${formatDate(issue.dueDate, dateFormat)}` : ""}
      </p>
    </li>
  );
}

function IssueStack({
  issues,
  dateFormat,
  empty,
}: {
  issues: WorkloadIssue[];
  dateFormat: string;
  empty: string;
}) {
  if (issues.length === 0) {
    return <p className="text-xs text-muted-foreground">{empty}</p>;
  }
  return (
    <ul className="space-y-1.5">
      {issues.map((issue) => (
        <PlanIssue key={issue.id} issue={issue} dateFormat={dateFormat} />
      ))}
    </ul>
  );
}

export function TeamPlanBoard({
  view,
  periodStart,
  periodEnd,
  previousHref,
  nextHref,
  weekHref,
  monthHref,
  todayHref,
  allHref,
  dateFormat,
  rows,
}: {
  view: PlanView;
  periodStart: string;
  periodEnd: string;
  previousHref: string;
  nextHref: string;
  weekHref: string;
  monthHref: string;
  todayHref: string;
  allHref?: string;
  dateFormat: string;
  rows: Array<{
    userId: string;
    name: string;
    employeeCode: string | null;
    employmentStatus: string | null;
    plan: MemberPlan;
  }>;
}) {
  const weekdayHeaders = rows[0]?.plan.days.slice(0, 7).map((day) => weekdayLabel(day.date)) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {allHref ? (
            <Link href={allHref} className={buttonClassName({ variant: "secondary", size: "sm" })}>
              All
            </Link>
          ) : null}
          <Link href={weekHref} className={buttonClassName({ variant: view === "week" ? "primary" : "secondary", size: "sm" })}>
            Week
          </Link>
          <Link href={monthHref} className={buttonClassName({ variant: view === "month" ? "primary" : "secondary", size: "sm" })}>
            Month
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={previousHref} className={buttonClassName({ variant: "secondary", size: "sm" })}>
            Previous
          </Link>
          <p className="text-sm font-medium">
            {planPeriodLabel({
              view,
              start: periodStart,
              end: periodEnd,
              formatDate: (value) => formatDate(value, dateFormat),
            })}
          </p>
          <Link href={nextHref} className={buttonClassName({ variant: "secondary", size: "sm" })}>
            Next
          </Link>
          <Link href={todayHref} className={buttonClassName({ variant: "secondary", size: "sm" })}>
            Today
          </Link>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No members" description="Add members to see their week and month plans." />
      ) : (
        rows.map((row) => (
          <article key={row.userId} className="space-y-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">{row.name}</h2>
                <p className="text-sm text-muted-foreground">
                  {row.employeeCode ?? "No code"}
                  {row.employmentStatus === "ON_LEAVE" ? " · On leave" : ""}
                  {` · ${row.plan.plannedCount} planned · ${formatHours(row.plan.freeHours)} free`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge>{formatHours(row.plan.allocatedHours)} planned</Badge>
                <Badge>{formatHours(row.plan.capacityHours)} capacity</Badge>
              </div>
            </div>

            {row.plan.overdue.length > 0 ? (
              <div className="space-y-2">
                <h3 className="text-sm font-medium text-muted">Overdue</h3>
                <IssueStack issues={row.plan.overdue} dateFormat={dateFormat} empty="" />
              </div>
            ) : null}

            {view === "week" ? (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-7">
                {row.plan.days.map((day) => (
                  <section
                    key={day.date}
                    className={`min-h-36 rounded-xl border border-border p-3 ${
                      day.weekend ? "bg-background" : "bg-hover/40"
                    }`}
                  >
                    <p className="text-xs font-medium text-muted">
                      {weekdayLabel(day.date)} · {formatDate(day.date, dateFormat)}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {day.issues.length} {day.issues.length === 1 ? "item" : "items"} ·{" "}
                      {formatHours(day.freeHours)} free
                    </p>
                    <div className="mt-2">
                      <IssueStack
                        issues={day.issues}
                        dateFormat={dateFormat}
                        empty="No planned work"
                      />
                    </div>
                  </section>
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <div className="grid grid-cols-7 gap-2">
                  {weekdayHeaders.map((label) => (
                    <p key={label} className="px-1 text-xs font-medium text-muted">
                      {label}
                    </p>
                  ))}
                  {row.plan.days.map((day) => (
                    <section
                      key={day.date}
                      className={`min-h-28 rounded-xl border border-border p-2 ${
                        day.inPeriod ? "bg-hover/40" : "bg-background opacity-60"
                      }`}
                    >
                      <p className="text-xs font-medium">{formatDate(day.date, dateFormat)}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {day.issues.length} planned
                      </p>
                      <ul className="mt-2 space-y-1">
                        {day.issues.slice(0, 3).map((issue) => (
                          <li key={issue.id}>
                            <Link
                              href={`/projects/${issue.projectId}?issue=${issue.id}`}
                              className="block truncate text-[11px] underline"
                              title={`${issue.issueKey} · ${issue.title}`}
                            >
                              {issue.issueKey}
                            </Link>
                          </li>
                        ))}
                        {day.issues.length > 3 ? (
                          <li className="text-[11px] text-muted-foreground">
                            +{day.issues.length - 3} more
                          </li>
                        ) : null}
                      </ul>
                    </section>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <h3 className="text-sm font-medium text-muted">Unscheduled open work</h3>
              {row.plan.unscheduled.length === 0 ? (
                <p className="text-xs text-muted-foreground">No unscheduled open work.</p>
              ) : (
                <ul className="space-y-2">
                  {row.plan.unscheduled.map((issue) => (
                    <li
                      key={issue.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2"
                    >
                      <div>
                        <Link
                          href={`/projects/${issue.projectId}?issue=${issue.id}`}
                          className="text-sm font-medium underline"
                        >
                          {issue.issueKey} · {issue.title}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {issue.projectName} · {issue.statusName}
                          {issue.sprintName ? ` · ${issue.sprintName}` : " · Backlog"}
                        </p>
                      </div>
                      <Badge>{issuePriorityLabel(issue.priority)}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </article>
        ))
      )}
    </div>
  );
}
