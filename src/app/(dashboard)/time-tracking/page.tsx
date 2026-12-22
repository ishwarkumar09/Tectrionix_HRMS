import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { ManualTimeForm } from "@/components/time-tracking/manual-time-form";
import { TimeEntryList } from "@/components/time-tracking/time-entry-list";
import { buttonClassName } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { KpiCard } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { listEmployeesForAttendanceScope } from "@/db/queries/attendance";
import { listProjectsForUser } from "@/db/queries/projects";
import {
  getRunningTimeEntry,
  listIssuesForTimeReports,
  listTimeEntries,
  listTrackableIssues,
} from "@/db/queries/time-tracking";
import { getLocalWorkDate, zonedLocalToUtc } from "@/lib/attendance-dates";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { formatDateTime, formatDurationMinutes } from "@/lib/format";
import { requirePageAccess } from "@/lib/page-access";
import { isProjectAdmin } from "@/lib/project-access";
import {
  canEditTimeEntry,
  canTrackOwnTime,
  canViewTimeReports,
  sumDurationMinutes,
} from "@/lib/time-tracking";
import { timeReportQuerySchema } from "@/lib/validators/time-tracking";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function TimeTrackingContent({ searchParams }: { searchParams: SearchParams }) {
  const access = await requirePageAccess(["issues.read", "employees.read_self"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view time tracking."
        />
      </section>
    );
  }

  const employee = await getEmployeeByUserId(access.user.id);
  const timezone = await getOrganizationTimezone();
  const dateFormat = await getOrganizationDateFormat();
  const today = getLocalWorkDate(new Date(), timezone);
  const raw = await searchParams;
  const parsed = timeReportQuerySchema.safeParse({
    employeeId: firstValue(raw.employeeId) ?? "",
    projectId: firstValue(raw.projectId) ?? "",
    issueId: firstValue(raw.issueId) ?? "",
    from: firstValue(raw.from) ?? "",
    to: firstValue(raw.to) ?? "",
  });
  const filters = parsed.success ? parsed.data : timeReportQuerySchema.parse({});
  const links = await listManagerLinks();
  const visibleIds = visibleEmployeeIds(
    access.user,
    employee?.id ?? null,
    links,
  );
  const reportScope = canViewTimeReports(access.user)
    ? visibleIds
      ? [...visibleIds]
      : null
    : employee
      ? [employee.id]
      : [];
  const requestedEmployeeOutOfScope = Boolean(
    filters.employeeId && reportScope && !reportScope.includes(filters.employeeId),
  );
  const projects = await listProjectsForUser(access.user.id, isProjectAdmin(access.user));
  const visibleProjectIds = new Set(projects.map((project) => project.id));
  const requestedProjectOutOfScope = Boolean(
    filters.projectId && !visibleProjectIds.has(filters.projectId),
  );

  const [running, ownIssues, reportEmployees, entries] = await Promise.all([
    employee ? getRunningTimeEntry(employee.id) : Promise.resolve(null),
    listTrackableIssues(access.user.id),
    canViewTimeReports(access.user)
      ? listEmployeesForAttendanceScope(visibleIds)
      : Promise.resolve([]),
    requestedEmployeeOutOfScope || requestedProjectOutOfScope
      ? Promise.resolve([])
      : listTimeEntries({
          employeeId: filters.employeeId,
          employeeIds: filters.employeeId ? undefined : reportScope,
          projectId: filters.projectId,
          issueId: filters.issueId,
          from: filters.from ? zonedLocalToUtc(filters.from, "00:00", timezone) : undefined,
          to: filters.to ? zonedLocalToUtc(filters.to, "23:59", timezone) : undefined,
        }),
  ]);
  const reportIssues = await listIssuesForTimeReports(
    filters.projectId && visibleProjectIds.has(filters.projectId)
      ? [filters.projectId]
      : projects.map((project) => project.id),
  );

  const completedMinutes = sumDurationMinutes(entries);
  const estimateMinutes = [
    ...new Map(entries.map((entry) => [entry.issueId, entry.estimateMinutes ?? 0])).values(),
  ].reduce((total, value) => total + value, 0);

  const exportParams = new URLSearchParams();
  if (filters.employeeId && !requestedEmployeeOutOfScope) {
    exportParams.set("employeeId", filters.employeeId);
  }
  if (filters.projectId) exportParams.set("projectId", filters.projectId);
  if (filters.issueId) exportParams.set("issueId", filters.issueId);
  if (filters.from) exportParams.set("from", filters.from);
  if (filters.to) exportParams.set("to", filters.to);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Time Tracking"
        description="Task timers and manual entries stay separate from attendance."
        actions={
          <>
            {canTrackOwnTime(access.user) ? (
              <ManualTimeForm
                presentation="dialog"
                defaultDate={today}
                issues={ownIssues.map((issue) => ({
                  id: issue.id,
                  label: `${issue.issueKey} · ${issue.title}`,
                }))}
              />
            ) : null}
            {canViewTimeReports(access.user) ? (
              <Link
                href={`/api/time-tracking/export?${exportParams.toString()}`}
                className={buttonClassName({ variant: "secondary" })}
              >
                Export CSV
              </Link>
            ) : null}
          </>
        }
      />

      {running ? (
        <article className="rounded-2xl border border-border bg-card p-5 text-sm">
          <h2 className="text-sm font-medium text-muted">Running timer</h2>
          <p className="mt-2 font-medium">
            {running.issueKey} · {running.issueTitle}
          </p>
          <p className="text-muted-foreground">
            Started {formatDateTime(running.startedAt, timezone, dateFormat)}
          </p>
        </article>
      ) : null}

      <form>
        <FilterBar>
          <input
            type="date"
            name="from"
            defaultValue={filters.from ?? ""}
            aria-label="From date"
            className={filterControlClassName}
          />
          <input
            type="date"
            name="to"
            defaultValue={filters.to ?? ""}
            aria-label="To date"
            className={filterControlClassName}
          />
          <select
            name="projectId"
            defaultValue={filters.projectId ?? ""}
            aria-label="Project"
            className={filterControlClassName}
          >
            <option value="">All projects</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.key} · {project.name}
              </option>
            ))}
          </select>
          {canViewTimeReports(access.user) ? (
            <select
              name="employeeId"
              defaultValue={filters.employeeId ?? ""}
              aria-label="Employee"
              className={filterControlClassName}
            >
              <option value="">All employees</option>
              {reportEmployees.map((row) => (
                <option key={row.id} value={row.id}>
                  {employeeDisplayName(row)}
                </option>
              ))}
            </select>
          ) : null}
          <select
            name="issueId"
            defaultValue={filters.issueId ?? ""}
            aria-label="Issue"
            className={filterControlClassName}
          >
            <option value="">All issues</option>
            {reportIssues.map((issue) => (
              <option key={issue.id} value={issue.id}>
                {issue.issueKey} · {issue.title}
              </option>
            ))}
          </select>
          <button type="submit" className={buttonClassName({ variant: "secondary", className: "shrink-0" })}>
            Apply
          </button>
        </FilterBar>
      </form>

      <div className="grid gap-4 md:grid-cols-3">
        <KpiCard label="Logged time" value={formatDurationMinutes(completedMinutes)} />
        <KpiCard label="Estimated time" value={formatDurationMinutes(estimateMinutes)} />
        <KpiCard label="Entries" value={entries.length} />
      </div>

      <TimeEntryList
        timezone={timezone}
        dateFormat={dateFormat}
        entries={entries.map((entry) => ({
          id: entry.id,
          issueKey: entry.issueKey,
          issueTitle: entry.issueTitle,
          projectName: entry.projectName,
          employeeName: entry.employeeName,
          startedAt: entry.startedAt.toISOString(),
          durationMinutes: entry.durationMinutes,
          description: entry.description,
          source: entry.source,
          status: entry.status,
          canEdit: canEditTimeEntry(access.user, entry),
          billable: entry.billable,
          timesheetId: entry.timesheetId,
        }))}
      />
    </section>
  );
}

export default function TimeTrackingPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TimeTrackingContent searchParams={searchParams} />
    </Suspense>
  );
}
