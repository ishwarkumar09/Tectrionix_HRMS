import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { buttonClassName } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { KpiCard } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import { listActiveDepartments } from "@/db/queries/departments";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { listProjectsForUser } from "@/db/queries/projects";
import {
  listAttendanceReportRows,
  listHeadcountRows,
  listIssueReportRows,
  listLeaveReportRows,
  listTimeReportRows,
  listVelocityRows,
} from "@/db/queries/reports";
import { attendanceStatusLabel } from "@/lib/attendance-constants";
import { getLocalWorkDate, zonedLocalToUtc } from "@/lib/attendance-dates";
import { visibleAttendanceEmployeeIds } from "@/lib/attendance-scope";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { visibleLeaveEmployeeIds } from "@/lib/leave-access";
import { employmentStatusLabel, workflowCategoryLabel } from "@/lib/status-labels";
import { formatDate, formatDurationMinutes, formatMonth } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";
import { isProjectAdmin } from "@/lib/project-access";
import {
  canViewHrReports,
  canViewProjectReports,
  canViewReport,
  defaultReportForUser,
} from "@/lib/report-access";
import {
  isOverdueIssue,
  paginateRows,
  remainingLeave,
  REPORT_DEFINITION_BY_REPORT,
  REPORT_METRIC_DEFINITIONS,
  REPORT_METRIC_LABELS,
  summarizeDailyAttendance,
  summarizeEstimatedVsActual,
  summarizeIssueStatus,
  summarizeMonthlyAttendance,
  summarizeWorkload,
} from "@/lib/report-metrics";
import { reportQuerySchema } from "@/lib/validators/reports";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function ReportsContent({ searchParams }: { searchParams: SearchParams }) {
  const access = await requirePageAccess(["reports.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="Reports are limited to authorized roles."
        />
      </section>
    );
  }

  const raw = await searchParams;
  const parsed = reportQuerySchema.safeParse({
    from: firstValue(raw.from) ?? "",
    to: firstValue(raw.to) ?? "",
    departmentId: firstValue(raw.departmentId) ?? "",
    projectId: firstValue(raw.projectId) ?? "",
    page: firstValue(raw.page) ?? "1",
    report: firstValue(raw.report) ?? defaultReportForUser(access.user),
  });
  const filters = parsed.success
    ? parsed.data
    : reportQuerySchema.parse({ report: defaultReportForUser(access.user) });

  if (!canViewReport(access.user, filters.report)) {
    return (
      <section className="space-y-6">
        <PageHeader title="Reports" />
        <EmptyState
          title="Report not available"
          description="This report is limited to roles that can view the underlying records."
        />
      </section>
    );
  }

  const employee = await getEmployeeByUserId(access.user.id);
  const links = await listManagerLinks();
  const timezone = await getOrganizationTimezone();
  const dateFormat = await getOrganizationDateFormat();
  const today = getLocalWorkDate(new Date(), timezone);
  const from = filters.from ?? today;
  const to = filters.to ?? today;
  const projects = canViewProjectReports(access.user)
    ? await listProjectsForUser(access.user.id, isProjectAdmin(access.user))
    : [];
  const projectIds = projects.map((project) => project.id);
  if (filters.projectId && !projectIds.includes(filters.projectId)) {
    return (
      <section className="space-y-6">
        <PageHeader title="Reports" />
        <EmptyState title="Project not available" description="You cannot view reports for that project." />
      </section>
    );
  }

  const hrVisibleIds = visibleEmployeeIds(access.user, employee?.id ?? null, links);
  const attendanceVisibleIds = visibleAttendanceEmployeeIds(
    access.user,
    employee?.id ?? null,
    links,
  );
  const leaveVisibleIds = visibleLeaveEmployeeIds(
    access.user,
    employee?.id ?? null,
    links,
  );

  const [departments, headcount, attendance, leave, issues, velocity, timeRows] = await Promise.all([
    canViewHrReports(access.user) ? listActiveDepartments() : Promise.resolve([]),
    listHeadcountRows({ departmentId: filters.departmentId, visibleIds: hrVisibleIds }),
    listAttendanceReportRows({
      from,
      to,
      departmentId: filters.departmentId,
      visibleIds: attendanceVisibleIds,
    }),
    listLeaveReportRows({ departmentId: filters.departmentId, visibleIds: leaveVisibleIds }),
    listIssueReportRows({ projectId: filters.projectId, projectIds }),
    listVelocityRows({ projectId: filters.projectId, projectIds }),
    listTimeReportRows({
      from: zonedLocalToUtc(from, "00:00", timezone),
      to: zonedLocalToUtc(to, "23:59", timezone),
      projectId: filters.projectId,
      projectIds,
      visibleIds: hrVisibleIds,
    }),
  ]);

  const daily = summarizeDailyAttendance(attendance);
  const monthly = summarizeMonthlyAttendance(attendance);
  const lateEarly = attendance.filter(
    (row) => row.lateByMinutes > 0 || row.earlyLeaveByMinutes > 0,
  );
  const issueStatus = summarizeIssueStatus(issues);
  const workload = summarizeWorkload(issues);
  const blockedOverdue = issues.filter(
    (issue) => issue.isBlocked || isOverdueIssue(issue.dueDate, today, issue.statusCategory),
  );
  const estimateRows = summarizeEstimatedVsActual(timeRows);

  const exportParams = new URLSearchParams();
  exportParams.set("report", filters.report);
  exportParams.set("from", from);
  exportParams.set("to", to);
  if (filters.departmentId) exportParams.set("departmentId", filters.departmentId);
  if (filters.projectId) exportParams.set("projectId", filters.projectId);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Reports"
        description="Role-scoped metrics from live attendance, leave, project, and task-time records."
        actions={
          <Link
            href={`/api/reports/export?${exportParams.toString()}`}
            className={buttonClassName({ variant: "secondary" })}
          >
            Export CSV
          </Link>
        }
      />

      <form method="get">
        <FilterBar>
          <input type="date" name="from" defaultValue={from} aria-label="From date" className={filterControlClassName} />
          <input type="date" name="to" defaultValue={to} aria-label="To date" className={filterControlClassName} />
          {canViewHrReports(access.user) ? (
            <select name="departmentId" defaultValue={filters.departmentId ?? ""} aria-label="Department" className={filterControlClassName}>
              <option value="">All departments</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
          ) : null}
          {canViewProjectReports(access.user) ? (
            <select name="projectId" defaultValue={filters.projectId ?? ""} aria-label="Project" className={filterControlClassName}>
              <option value="">All projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.key} · {project.name}
                </option>
              ))}
            </select>
          ) : null}
          <select name="report" defaultValue={filters.report} aria-label="Report" className={filterControlClassName}>
            {canViewHrReports(access.user) ? (
              <>
                <option value="headcount">Headcount</option>
                <option value="attendance">Daily attendance</option>
                <option value="monthly-attendance">Monthly attendance</option>
                <option value="late-early">Late and early</option>
                <option value="leave">Leave usage</option>
              </>
            ) : null}
            {canViewProjectReports(access.user) ? (
              <>
                <option value="issues">Issue status</option>
                <option value="blocked-overdue">Blocked and overdue</option>
                <option value="workload">Workload</option>
                <option value="velocity">Sprint velocity</option>
                <option value="time">Task time</option>
                <option value="estimate">Estimated vs actual</option>
              </>
            ) : null}
          </select>
          <button type="submit" className={buttonClassName({ variant: "secondary", className: "shrink-0" })}>
            Apply
          </button>
        </FilterBar>
      </form>

      <div className="grid gap-4 md:grid-cols-4">
        <KpiCard label="Headcount" value={headcount.reduce((sum, row) => sum + row.count, 0)} />
        <KpiCard label="Present records" value={daily.present} />
        <KpiCard label="Open issues" value={issues.filter((issue) => issue.statusCategory !== "DONE").length} />
        <KpiCard
          label="Completed task time"
          value={formatDurationMinutes(timeRows.reduce((sum, row) => sum + (row.durationMinutes ?? 0), 0))}
        />
      </div>

      <article className="rounded-2xl border border-border bg-card p-5 text-sm">
        <h2 className="font-medium">How this report is calculated</h2>
        <p className="mt-2 text-muted-foreground">
          <span className="font-medium text-foreground">
            {REPORT_METRIC_LABELS[REPORT_DEFINITION_BY_REPORT[filters.report]]}:
          </span>{" "}
          {REPORT_METRIC_DEFINITIONS[REPORT_DEFINITION_BY_REPORT[filters.report]]}
        </p>
        <details className="mt-4">
          <summary className="cursor-pointer font-medium">All metric definitions</summary>
          <ul className="mt-3 space-y-2 text-muted-foreground">
            {Object.entries(REPORT_METRIC_DEFINITIONS).map(([key, definition]) => (
              <li key={key}>
                <span className="font-medium text-foreground">
                  {REPORT_METRIC_LABELS[key as keyof typeof REPORT_METRIC_LABELS]}:
                </span>{" "}
                {definition}
              </li>
            ))}
          </ul>
        </details>
      </article>

      {filters.report === "headcount" ? (
        <DataTable
          columns={[
            { key: "department", header: "Department", render: (row) => row.departmentName ?? "Unassigned" },
            { key: "status", header: "Status", render: (row) => employmentStatusLabel(row.status) },
            { key: "count", header: "Employees", render: (row) => row.count },
          ]}
          rows={headcount}
          emptyTitle="No headcount data"
          emptyDescription="Employee records in your scope will appear here."
          getRowKey={(row) => `${row.departmentName ?? "none"}-${row.status}`}
        />
      ) : null}

      {filters.report === "attendance" ? (
        <>
          <p className="text-sm text-muted-foreground">
            Daily attendance from {formatDate(from, dateFormat)} to {formatDate(to, dateFormat)}. Present {daily.present}, absent {daily.absent}, on leave {daily.onLeave}.
          </p>
          <PagedTable
            page={filters.page}
            filters={exportParams}
            rows={attendance}
            emptyTitle="No attendance records"
            emptyDescription="Attendance in this range will appear here."
            getRowKey={(row) => row.id}
            columns={[
              { key: "employee", header: "Employee", render: (row) => `${employeeDisplayName(row)} · ${row.employeeCode}` },
              { key: "date", header: "Work date", render: (row) => formatDate(row.workDate, dateFormat) },
              { key: "status", header: "Status", render: (row) => attendanceStatusLabel(row.status) },
              { key: "late", header: "Late", render: (row) => formatDurationMinutes(row.lateByMinutes) },
              { key: "early", header: "Early leave", render: (row) => formatDurationMinutes(row.earlyLeaveByMinutes) },
            ]}
          />
        </>
      ) : null}

      {filters.report === "monthly-attendance" ? (
        <PagedTable
          page={filters.page}
          filters={exportParams}
          rows={monthly}
          emptyTitle="No monthly attendance"
          emptyDescription="Monthly totals use organization-local work dates in the selected range."
          getRowKey={(row) => `${row.employeeId}-${row.month}`}
          columns={[
            { key: "employee", header: "Employee", render: (row) => `${employeeDisplayName(row)} · ${row.employeeCode}` },
            { key: "month", header: "Month", render: (row) => formatMonth(row.month) },
            { key: "present", header: "Present", render: (row) => row.present },
            { key: "absent", header: "Absent", render: (row) => row.absent },
            { key: "leave", header: "On leave", render: (row) => row.onLeave },
            { key: "late", header: "Late", render: (row) => row.late },
            { key: "worked", header: "Worked", render: (row) => formatDurationMinutes(row.workedMinutes) },
          ]}
        />
      ) : null}

      {filters.report === "late-early" ? (
        <PagedTable
          page={filters.page}
          filters={exportParams}
          rows={lateEarly}
          emptyTitle="No late or early records"
          emptyDescription="Late arrivals and early departures in this range will appear here."
          getRowKey={(row) => row.id}
          columns={[
            { key: "employee", header: "Employee", render: (row) => `${employeeDisplayName(row)} · ${row.employeeCode}` },
            { key: "date", header: "Work date", render: (row) => formatDate(row.workDate, dateFormat) },
            { key: "late", header: "Late", render: (row) => formatDurationMinutes(row.lateByMinutes) },
            { key: "early", header: "Early leave", render: (row) => formatDurationMinutes(row.earlyLeaveByMinutes) },
          ]}
        />
      ) : null}

      {filters.report === "leave" ? (
        <PagedTable
          page={filters.page}
          filters={exportParams}
          rows={leave.balances}
          emptyTitle="No leave balances"
          emptyDescription="Leave balances in your scope will appear here."
          getRowKey={(row) => `${row.employeeId}-${row.leaveTypeName}-${row.periodYear}`}
          columns={[
            { key: "employee", header: "Employee", render: (row) => `${employeeDisplayName(row)} · ${row.employeeCode}` },
            { key: "type", header: "Leave type", render: (row) => row.leaveTypeName },
            { key: "used", header: "Used", render: (row) => row.used },
            { key: "remaining", header: "Remaining", render: (row) => remainingLeave(row) },
          ]}
        />
      ) : null}

      {filters.report === "issues" ? (
        <DataTable
          columns={[
            { key: "status", header: "Status", render: (row) => row.statusName },
            { key: "category", header: "Category", render: (row) => workflowCategoryLabel(row.statusCategory) },
            { key: "count", header: "Issues", render: (row) => row.count },
          ]}
          rows={issueStatus}
          emptyTitle="No issues"
          emptyDescription="Visible project issues will appear here."
          getRowKey={(row) => row.statusName}
        />
      ) : null}

      {filters.report === "blocked-overdue" ? (
        <PagedTable
          page={filters.page}
          filters={exportParams}
          rows={blockedOverdue}
          emptyTitle="No blocked or overdue issues"
          emptyDescription="Blocked and overdue issues in visible projects will appear here."
          getRowKey={(row) => row.id}
          columns={[
            { key: "issue", header: "Issue", render: (row) => `${row.issueKey} · ${row.title}` },
            { key: "project", header: "Project", render: (row) => row.projectName },
            { key: "assignee", header: "Assignee", render: (row) => row.assigneeName ?? "Unassigned" },
            { key: "flags", header: "Flags", render: (row) => [row.isBlocked ? "Blocked" : null, isOverdueIssue(row.dueDate, today, row.statusCategory) ? "Overdue" : null].filter(Boolean).join(", ") },
          ]}
        />
      ) : null}

      {filters.report === "workload" ? (
        <DataTable
          columns={[
            { key: "assignee", header: "Assignee", render: (row) => row.assigneeName },
            { key: "open", header: "Open", render: (row) => row.open },
            { key: "blocked", header: "Blocked", render: (row) => row.blocked },
            { key: "done", header: "Done", render: (row) => row.done },
          ]}
          rows={workload}
          emptyTitle="No workload"
          emptyDescription="Open issue counts by assignee will appear here."
          getRowKey={(row) => row.assigneeName}
        />
      ) : null}

      {filters.report === "velocity" ? (
        <DataTable
          columns={[
            { key: "sprint", header: "Sprint", render: (row) => row.name },
            { key: "project", header: "Project", render: (row) => row.projectName },
            { key: "committed", header: "Committed", render: (row) => row.committedPoints ?? 0 },
            { key: "completed", header: "Completed", render: (row) => row.completedPoints ?? 0 },
          ]}
          rows={velocity}
          emptyTitle="No completed sprints"
          emptyDescription="Velocity uses completed sprint points only."
          getRowKey={(row) => row.id}
        />
      ) : null}

      {filters.report === "time" ? (
        <PagedTable
          page={filters.page}
          filters={exportParams}
          rows={timeRows}
          emptyTitle="No task time"
          emptyDescription="Completed task time in this range will appear here."
          getRowKey={(row) => `${row.issueId}-${row.employeeId}-${row.durationMinutes}-${row.issueKey}`}
          columns={[
            { key: "employee", header: "Employee", render: (row) => `${row.employeeName} · ${row.employeeCode}` },
            { key: "project", header: "Project", render: (row) => row.projectName },
            { key: "issue", header: "Issue", render: (row) => `${row.issueKey} · ${row.issueTitle}` },
            { key: "minutes", header: "Duration", render: (row) => formatDurationMinutes(row.durationMinutes ?? 0) },
          ]}
        />
      ) : null}

      {filters.report === "estimate" ? (
        <PagedTable
          page={filters.page}
          filters={exportParams}
          rows={estimateRows}
          emptyTitle="No estimate comparison"
          emptyDescription="Estimated and actual task minutes will appear here."
          getRowKey={(row) => row.issueId}
          columns={[
            { key: "issue", header: "Issue", render: (row) => `${row.issueKey} · ${row.issueTitle}` },
            { key: "estimate", header: "Estimate", render: (row) => formatDurationMinutes(row.estimateMinutes) },
            { key: "actual", header: "Actual", render: (row) => formatDurationMinutes(row.actualMinutes) },
          ]}
        />
      ) : null}
    </section>
  );
}


function PagedTable<T>({
  page,
  filters,
  rows,
  columns,
  emptyTitle,
  emptyDescription,
  getRowKey,
}: {
  page: number;
  filters: URLSearchParams;
  rows: T[];
  columns: Array<{ key: string; header: string; render: (row: T) => React.ReactNode }>;
  emptyTitle: string;
  emptyDescription: string;
  getRowKey: (row: T) => string;
}) {
  const paged = paginateRows(rows, page);
  const previous = new URLSearchParams(filters);
  previous.set("page", String(Math.max(1, paged.page - 1)));
  const next = new URLSearchParams(filters);
  next.set("page", String(Math.min(paged.totalPages, paged.page + 1)));
  return (
    <div className="space-y-3">
      <DataTable
        tableId={`reports-${filters.get("report") ?? "table"}`}
        columns={columns}
        rows={paged.rows}
        emptyTitle={emptyTitle}
        emptyDescription={emptyDescription}
        getRowKey={getRowKey}
        enableSearch={false}
        serverPagination={{
          page: paged.page,
          totalPages: paged.totalPages,
          total: rows.length,
          pageSize: paged.pageSize,
          previousHref: paged.page > 1 ? `/reports?${previous.toString()}` : undefined,
          nextHref: paged.page < paged.totalPages ? `/reports?${next.toString()}` : undefined,
        }}
      />
    </div>
  );
}

export default function ReportsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReportsContent searchParams={searchParams} />
    </Suspense>
  );
}
