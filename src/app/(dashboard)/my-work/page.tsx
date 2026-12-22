import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { IssueTimerControls } from "@/components/time-tracking/issue-timer-controls";
import { Badge } from "@/components/ui/badge";
import { buttonClassName } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { listAssignedIssues } from "@/db/queries/projects";
import { getRunningTimeEntry } from "@/db/queries/time-tracking";
import { formatDate } from "@/lib/format";
import { getOrganizationDateFormat } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";
import { ISSUE_PRIORITIES, ISSUE_TYPES } from "@/lib/project-constants";
import { issuePriorityLabel, issueTypeLabel } from "@/lib/status-labels";
import { canTrackOwnTime } from "@/lib/time-tracking";
import { filterIssuesByVisibleProjects } from "@/lib/visible-assigned-issues";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function MyWorkContent({ searchParams }: { searchParams: SearchParams }) {
  const access = await requirePageAccess(["issues.read", "employees.read_self"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view assigned work."
        />
      </section>
    );
  }

  const raw = await searchParams;
  const projectId = firstValue(raw.projectId) ?? "";
  const type = firstValue(raw.type) ?? "";
  const priority = firstValue(raw.priority) ?? "";
  const status = firstValue(raw.status) ?? "";
  const employee = await getEmployeeByUserId(access.user.id);
  const dateFormat = await getOrganizationDateFormat();
  const [assigned, running] = await Promise.all([
    listAssignedIssues(access.user.id),
    employee ? getRunningTimeEntry(employee.id) : Promise.resolve(null),
  ]);
  const issues = await filterIssuesByVisibleProjects(assigned, access.user);
  const projects = [...new Map(issues.map((issue) => [issue.projectId, issue.projectName])).entries()];
  const statuses = [...new Set(issues.map((issue) => issue.statusName))].sort();
  const filtered = issues.filter((issue) => {
    if (projectId && issue.projectId !== projectId) {
      return false;
    }
    if (type && issue.type !== type) {
      return false;
    }
    if (priority && issue.priority !== priority) {
      return false;
    }
    if (status && issue.statusName !== status) {
      return false;
    }
    return true;
  });

  return (
    <section className="space-y-6">
      <PageHeader
        title="My Work"
        description="Issues assigned to you across projects you can access."
      />
      <form>
        <FilterBar>
          <select
            name="projectId"
            defaultValue={projectId}
            aria-label="Project"
            className={filterControlClassName}
          >
            <option value="">All projects</option>
            {projects.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <select name="type" defaultValue={type} aria-label="Issue type" className={filterControlClassName}>
            <option value="">All types</option>
            {ISSUE_TYPES.map((value) => (
              <option key={value} value={value}>
                {issueTypeLabel(value)}
              </option>
            ))}
          </select>
          <select
            name="priority"
            defaultValue={priority}
            aria-label="Priority"
            className={filterControlClassName}
          >
            <option value="">All priorities</option>
            {ISSUE_PRIORITIES.map((value) => (
              <option key={value} value={value}>
                {issuePriorityLabel(value)}
              </option>
            ))}
          </select>
          <select
            name="status"
            defaultValue={status}
            aria-label="Status"
            className={filterControlClassName}
          >
            <option value="">All statuses</option>
            {statuses.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
          <button type="submit" className={buttonClassName({ variant: "secondary", className: "shrink-0" })}>
            Apply
          </button>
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
            : "Try a different project, type, priority, or status filter."
        }
        searchPlaceholder="Search issue key or title"
        columns={[
          {
            key: "issue",
            header: "Issue",
            hideable: false,
            render: (row) => (
              <Link href={`/projects/${row.projectId}?issue=${row.id}`} className="font-medium underline">
                {row.parentId ? "↳ " : ""}
                {row.issueKey} · {row.title}
              </Link>
            ),
            searchValue: (row) => `${row.issueKey} ${row.title} ${row.projectName}`,
            sortValue: (row) => row.issueKey,
          },
          {
            key: "project",
            header: "Project",
            render: (row) => row.projectName,
            searchValue: (row) => row.projectName,
          },
          {
            key: "type",
            header: "Type",
            render: (row) => issueTypeLabel(row.type),
          },
          {
            key: "priority",
            header: "Priority",
            render: (row) => <Badge>{issuePriorityLabel(row.priority)}</Badge>,
          },
          {
            key: "status",
            header: "Status",
            render: (row) => row.statusName,
          },
          {
            key: "due",
            header: "Due",
            render: (row) => (row.dueDate ? formatDate(row.dueDate, dateFormat) : "Not set"),
            sortValue: (row) => row.dueDate ?? "",
          },
          {
            key: "timer",
            header: "Timer",
            sortable: false,
            render: (row) => (
              <IssueTimerControls
                issueId={row.id}
                issueLabel={`${row.issueKey} · ${row.title}`}
                runningIssueId={running?.issueId ?? null}
                canTrack={canTrackOwnTime(access.user)}
              />
            ),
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
