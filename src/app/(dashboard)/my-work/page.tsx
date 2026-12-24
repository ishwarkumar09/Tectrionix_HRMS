import { Suspense } from "react";
import Link from "next/link";
import { TeamPlanBoard } from "@/components/dashboard/team-plan";
import { PersonalWorkloadDashboard } from "@/components/dashboard/workload-panels";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { listAssignedIssues } from "@/db/queries/projects";
import { getWorkloadPerson, listAssignedWorkloadIssues } from "@/db/queries/workload";
import { getLocalWorkDate } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import {
  getOrganizationDateFormat,
  getOrganizationTimezone,
  getOrganizationWeekStartsOn,
} from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";
import {
  buildMemberPlan,
  issueInPlanPeriod,
  planPeriod,
  shiftPlanAnchor,
  type PlanView,
} from "@/lib/plan";
import { ISSUE_PRIORITIES, ISSUE_TYPES } from "@/lib/project-constants";
import { issuePriorityLabel, issueTypeLabel } from "@/lib/status-labels";
import { summarizeWorkload } from "@/lib/workload";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;
type MyWorkView = "all" | PlanView;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function parseView(value: string | undefined): MyWorkView {
  if (value === "month" || value === "week") {
    return value;
  }
  return "all";
}

function parseAnchor(value: string | undefined, today: string) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : today;
}

function myWorkHref(input: {
  view: MyWorkView;
  start?: string;
  projectId?: string;
  type?: string;
  priority?: string;
  status?: string;
}) {
  const params = new URLSearchParams();
  if (input.view !== "all") {
    params.set("view", input.view);
  }
  if (input.start && input.view !== "all") {
    params.set("start", input.start);
  }
  if (input.projectId) params.set("projectId", input.projectId);
  if (input.type) params.set("type", input.type);
  if (input.priority) params.set("priority", input.priority);
  if (input.status) params.set("status", input.status);
  const query = params.toString();
  return query ? `/my-work?${query}` : "/my-work";
}

async function MyWorkContent({ searchParams }: { searchParams: SearchParams }) {
  const access = await requirePageAccess(["issues.read", "projects.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
      </section>
    );
  }

  const raw = await searchParams;
  const projectId = firstValue(raw.projectId) ?? "";
  const type = firstValue(raw.type) ?? "";
  const priority = firstValue(raw.priority) ?? "";
  const status = firstValue(raw.status) ?? "";
  const view = parseView(firstValue(raw.view));
  const [dateFormat, timezone, weekStartsOn, person, assigned] = await Promise.all([
    getOrganizationDateFormat(),
    getOrganizationTimezone(),
    getOrganizationWeekStartsOn(),
    getWorkloadPerson(access.user.id),
    listAssignedWorkloadIssues([access.user.id]),
  ]);
  const today = getLocalWorkDate(new Date(), timezone);
  const anchor = parseAnchor(firstValue(raw.start), today);
  const summary = summarizeWorkload(assigned, {
    today,
    employmentType: person?.employmentType,
    employmentStatus: person?.employmentStatus,
  });
  const issues = await listAssignedIssues(access.user.id);
  const projects = [...new Map(issues.map((issue) => [issue.projectId, issue.projectName])).entries()];
  const statuses = [...new Set(issues.map((issue) => issue.statusName))].sort();
  const period = view === "all" ? null : planPeriod({ anchor, view, weekStartsOn });
  const plan =
    period && view !== "all"
      ? buildMemberPlan(assigned, {
          dates: period.dates,
          periodStart: period.start,
          periodEnd: period.end,
          employmentType: person?.employmentType,
          employmentStatus: person?.employmentStatus,
        })
      : null;
  const filtered = issues.filter((issue) => {
    if (projectId && issue.projectId !== projectId) return false;
    if (type && issue.type !== type) return false;
    if (priority && issue.priority !== priority) return false;
    if (status && issue.statusName !== status) return false;
    if (period && !issueInPlanPeriod(issue, period.start, period.end)) return false;
    return true;
  });
  const filterState = { projectId, type, priority, status };

  return (
    <section className="space-y-6">
      <PageHeader
        title="My Work"
        description="Your daily tasks, backlog, and week or month plan for assigned work."
      />
      <PersonalWorkloadDashboard
        name={person?.name ?? access.user.name}
        summary={summary}
        dateFormat={dateFormat}
      />
      {view === "all" || !period || !plan ? (
        <div className="flex flex-wrap items-center gap-2">
          <Link href={myWorkHref({ view: "all", ...filterState })} className={buttonClassName({ variant: "primary", size: "sm" })}>
            All
          </Link>
          <Link href={myWorkHref({ view: "week", start: anchor, ...filterState })} className={buttonClassName({ variant: "secondary", size: "sm" })}>
            Week
          </Link>
          <Link href={myWorkHref({ view: "month", start: anchor, ...filterState })} className={buttonClassName({ variant: "secondary", size: "sm" })}>
            Month
          </Link>
        </div>
      ) : (
        <TeamPlanBoard
          view={view}
          periodStart={period.start}
          periodEnd={period.end}
          previousHref={myWorkHref({
            view,
            start: shiftPlanAnchor(anchor, view, -1),
            ...filterState,
          })}
          nextHref={myWorkHref({
            view,
            start: shiftPlanAnchor(anchor, view, 1),
            ...filterState,
          })}
          weekHref={myWorkHref({ view: "week", start: anchor, ...filterState })}
          monthHref={myWorkHref({ view: "month", start: anchor, ...filterState })}
          todayHref={myWorkHref({ view, start: today, ...filterState })}
          allHref={myWorkHref({ view: "all", ...filterState })}
          dateFormat={dateFormat}
          rows={[
            {
              userId: access.user.id,
              name: person?.name ?? access.user.name,
              employeeCode: person?.employeeCode ?? null,
              employmentStatus: person?.employmentStatus ?? null,
              plan,
            },
          ]}
        />
      )}
      <form>
        {view !== "all" ? <input type="hidden" name="view" value={view} /> : null}
        {view !== "all" ? <input type="hidden" name="start" value={anchor} /> : null}
        <FilterBar>
          <select name="projectId" defaultValue={projectId} aria-label="Project" className={filterControlClassName}>
            <option value="">All projects</option>
            {projects.map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
          <select name="type" defaultValue={type} aria-label="Issue type" className={filterControlClassName}>
            <option value="">All types</option>
            {ISSUE_TYPES.map((value) => (
              <option key={value} value={value}>{issueTypeLabel(value)}</option>
            ))}
          </select>
          <select name="priority" defaultValue={priority} aria-label="Priority" className={filterControlClassName}>
            <option value="">All priorities</option>
            {ISSUE_PRIORITIES.map((value) => (
              <option key={value} value={value}>{issuePriorityLabel(value)}</option>
            ))}
          </select>
          <select name="status" defaultValue={status} aria-label="Status" className={filterControlClassName}>
            <option value="">All statuses</option>
            {statuses.map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
          <button type="submit" className={buttonClassName({ variant: "secondary", className: "shrink-0" })}>Apply</button>
        </FilterBar>
      </form>
      <DataTable
        tableId="my-work"
        rows={filtered}
        getRowKey={(row) => row.id}
        emptyTitle={issues.length === 0 ? "No assigned work yet" : "No matching issues"}
        emptyDescription={
          issues.length === 0
            ? "Assigned issues will appear here."
            : view === "all"
              ? "Try a different filter."
              : "No assigned work falls in this week or month."
        }
        searchPlaceholder="Search issue key or title"
        columns={[
          {
            key: "issue",
            header: "Issue",
            hideable: false,
            render: (row) => (
              <Link href={`/projects/${row.projectId}?issue=${row.id}`} className="font-medium underline">
                {row.issueKey} · {row.title}
              </Link>
            ),
            searchValue: (row) => `${row.issueKey} ${row.title} ${row.projectName}`,
            sortValue: (row) => row.issueKey,
          },
          { key: "project", header: "Project", render: (row) => row.projectName, searchValue: (row) => row.projectName },
          { key: "type", header: "Type", render: (row) => issueTypeLabel(row.type) },
          { key: "priority", header: "Priority", render: (row) => <Badge>{issuePriorityLabel(row.priority)}</Badge> },
          { key: "status", header: "Status", render: (row) => row.statusName },
          {
            key: "start",
            header: "Start",
            render: (row) => (row.startDate ? formatDate(row.startDate, dateFormat) : "Not set"),
            sortValue: (row) => row.startDate ?? "",
          },
          {
            key: "due",
            header: "Due",
            render: (row) => (row.dueDate ? formatDate(row.dueDate, dateFormat) : "Not set"),
            sortValue: (row) => row.dueDate ?? "",
          },
        ]}
      />
    </section>
  );
}

export default function MyWorkPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyWorkContent searchParams={searchParams} />
    </Suspense>
  );
}
