import { Suspense } from "react";
import Link from "next/link";
import { AttendanceHistory } from "@/components/attendance/attendance-history";
import { EmployeeSelfForm } from "@/components/employees/employee-self-form";
import { EmployeeStatusActions } from "@/components/employees/employee-status-actions";
import { RoleAssignmentForm } from "@/components/employees/role-assignment-form";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import {
  getDefaultAttendancePolicy,
  listAttendanceHistory,
} from "@/db/queries/attendance";
import {
  getEmployeeDetail,
  listAuditLogsForEntity,
  listManagerLinks,
} from "@/db/queries/employees";
import { listAssignableRoles } from "@/db/queries/roles";
import {
  listEmployeeLeaveBalances,
  listLeaveRequests,
} from "@/db/queries/leave";
import { listAssignedIssues } from "@/db/queries/projects";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { currentLeaveYear, leaveStatusLabel } from "@/lib/leave-constants";
import { getOrganizationTimezone } from "@/lib/organization";
import { ensureLeaveBalancesForEmployee } from "@/services/leave/balances";
import { visibleLeaveEmployeeIds } from "@/lib/leave-access";
import { canViewEmployeeAttendance } from "@/lib/attendance-access";
import { canManageEmployees, canViewEmployee } from "@/lib/employee-access";
import { getViewerEmployeeScope } from "@/lib/employee-viewer";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "employment", label: "Employment" },
  { id: "attendance", label: "Attendance" },
  { id: "leave", label: "Leave" },
  { id: "work", label: "Projects & Issues" },
  { id: "time", label: "Time Entries" },
  { id: "activity", label: "Activity" },
] as const;

type TabId = (typeof TABS)[number]["id"];

async function EmployeeDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const access = await requirePageAccess(["employees.read_self"]);
  const { id } = await params;
  const rawTab = (await searchParams).tab;
  const tab = TABS.some((item) => item.id === rawTab)
    ? (rawTab as TabId)
    : "overview";

  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view employee profiles."
        />
      </section>
    );
  }

  const scope = await getViewerEmployeeScope(access.user);
  if (!canViewEmployee(access.user, id, scope.viewerEmployee?.id ?? null, scope.links)) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You can only open employee profiles you are allowed to view."
        />
      </section>
    );
  }

  const detail = await getEmployeeDetail(id);
  if (!detail) {
    return (
      <section className="space-y-6">
        <PageHeader title="Employee not found" />
        <EmptyState
          title="No employee record"
          description="This employee does not exist or is no longer available."
        />
      </section>
    );
  }

  const canManage = canManageEmployees(access.user);
  const isSelf = scope.viewerEmployee?.id === detail.employee.id;
  const canAssignRoles = hasPermission(access.user, "users.update");
  const canReadAudit = hasPermission(access.user, "audit.read");
  const roles = canAssignRoles
    ? await listAssignableRoles(hasPermission(access.user, "settings.manage"))
    : [];
  const activity =
    tab === "activity" && canReadAudit
      ? await listAuditLogsForEntity("employee", detail.employee.id)
      : [];

  return (
    <section className="space-y-6">
      <PageHeader
        title={employeeDisplayName(detail.employee)}
        description={`${detail.employee.employeeCode} · ${detail.employee.workEmail}`}
        actions={
          canManage ? (
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/people/employees/${detail.employee.id}/edit`}
                className="rounded-lg border border-border px-3 py-2 text-sm"
              >
                Edit
              </Link>
              <EmployeeStatusActions
                employeeId={detail.employee.id}
                status={detail.employee.employmentStatus}
              />
            </div>
          ) : null
        }
      />
      <div className="flex flex-wrap gap-2">
        {TABS.map((item) => (
          <Link
            key={item.id}
            href={`/people/employees/${detail.employee.id}?tab=${item.id}`}
            className={`rounded-lg px-3 py-1.5 text-sm ${
              tab === item.id
                ? "bg-primary text-primary-foreground"
                : "border border-border"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </div>
      {tab === "overview" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <InfoCard
            title="Overview"
            rows={[
              ["Status", detail.employee.employmentStatus],
              ["Department", detail.department?.name ?? "Unassigned"],
              ["Designation", detail.designation?.name ?? "Unassigned"],
              [
                "Manager",
                detail.manager ? employeeDisplayName(detail.manager) : "None",
              ],
              ["Location", detail.employee.workLocation],
              ["Phone", detail.employee.phone ?? "Not set"],
            ]}
          />
          <InfoCard
            title="Account"
            rows={[
              ["Login email", detail.account?.email ?? "None"],
              ["Account status", detail.account?.status ?? "Unknown"],
              [
                "Roles",
                detail.roles.map((role) => role.name).join(", ") || "None",
              ],
            ]}
          />
          {isSelf && !canManage ? (
            <EmployeeSelfForm phone={detail.employee.phone ?? ""} />
          ) : null}
        </div>
      ) : null}
      {tab === "employment" ? (
        <div className="space-y-4">
          <InfoCard
            title="Employment"
            rows={[
              ["Joining date", detail.employee.joiningDate],
              ["Employment type", detail.employee.employmentType],
              ["Employment status", detail.employee.employmentStatus],
              ["Work location", detail.employee.workLocation],
              [
                "Direct reports",
                detail.reports.length === 0
                  ? "None"
                  : detail.reports
                      .map((report) => employeeDisplayName(report))
                      .join(", "),
              ],
            ]}
          />
          {canAssignRoles ? (
            <RoleAssignmentForm
              employeeId={detail.employee.id}
              assigned={detail.roles.map((role) => role.key)}
              roles={roles.map((role) => ({ key: role.key, name: role.name }))}
            />
          ) : null}
        </div>
      ) : null}
      {tab === "attendance" ? (
        canViewEmployeeAttendance(
          access.user,
          detail.employee.id,
          scope.viewerEmployee?.id ?? null,
          scope.links,
        ) ? (
          <AttendanceHistory
            rows={await listAttendanceHistory(detail.employee.id)}
            timezone={
              (await getDefaultAttendancePolicy())?.timezone ?? "Asia/Kolkata"
            }
          />
        ) : (
          <EmptyState
            title="Attendance is restricted"
            description="You can only view attendance you are allowed to access."
          />
        )
      ) : null}
      {tab === "leave" ? (
        <EmployeeLeaveTab
          employeeId={detail.employee.id}
          user={access.user}
          viewerEmployeeId={scope.viewerEmployee?.id ?? null}
        />
      ) : null}
      {tab === "work" ? (
        <EmployeeWorkTab userId={detail.employee.userId} />
      ) : null}
      {tab === "time" ? (
        <EmptyState
          title="Time entries are not available yet"
          description="Task time will appear here after time tracking is built."
        />
      ) : null}
      {tab === "activity" ? (
        canReadAudit ? (
          activity.length === 0 ? (
            <EmptyState
              title="No activity yet"
              description="Sensitive employee changes will appear here."
            />
          ) : (
            <ul className="space-y-3">
              {activity.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-2xl border border-border bg-card p-4 text-sm"
                >
                  <p className="font-medium">{entry.action}</p>
                  <p className="text-muted-foreground">
                    {entry.createdAt.toISOString()}
                  </p>
                </li>
              ))}
            </ul>
          )
        ) : (
          <EmptyState
            title="Activity is restricted"
            description="Audit history is available only to users with audit access."
          />
        )
      ) : null}
    </section>
  );
}

async function EmployeeLeaveTab({
  employeeId,
  user,
  viewerEmployeeId,
}: {
  employeeId: string;
  user: { id: string; permissions: readonly string[]; roles: readonly string[] };
  viewerEmployeeId: string | null;
}) {
  const links = await listManagerLinks();
  const visible = visibleLeaveEmployeeIds(user, viewerEmployeeId, links);
  if (visible && !visible.has(employeeId)) {
    return (
      <EmptyState
        title="Leave is restricted"
        description="You can only view leave you are allowed to access."
      />
    );
  }

  const timezone = await getOrganizationTimezone();
  const year = currentLeaveYear(getLocalWorkDate(new Date(), timezone));
  await ensureLeaveBalancesForEmployee(employeeId, year);
  const [balances, requests] = await Promise.all([
    listEmployeeLeaveBalances(employeeId, year),
    listLeaveRequests({ employeeId }),
  ]);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        {balances.map((balance) => (
          <article key={balance.id} className="rounded-2xl border border-border bg-card p-5 text-sm">
            <h2 className="font-medium">{balance.leaveTypeName}</h2>
            <p className="mt-2">Available {Number(balance.available)}</p>
          </article>
        ))}
      </div>
      {requests.length === 0 ? (
        <EmptyState
          title="No leave requests"
          description="Leave requests for this employee will appear here."
        />
      ) : (
        <ul className="space-y-2 text-sm">
          {requests.map((request) => (
            <li key={request.id} className="rounded-2xl border border-border bg-card p-4">
              {request.leaveTypeName} · {request.startDate} to {request.endDate} ·{" "}
              {leaveStatusLabel(request.status)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

async function EmployeeWorkTab({ userId }: { userId: string }) {
  const issues = await listAssignedIssues(userId);
  if (issues.length === 0) {
    return (
      <EmptyState
        title="No assigned work"
        description="Issues assigned to this employee will appear here."
      />
    );
  }

  return (
    <ul className="space-y-2 text-sm">
      {issues.map((issue) => (
        <li key={issue.id} className="rounded-2xl border border-border bg-card p-4">
          <Link href={`/projects/${issue.projectId}?issue=${issue.id}`} className="font-medium underline">
            {issue.issueKey} · {issue.title}
          </Link>
          <p className="text-muted-foreground">
            {issue.projectName} · {issue.statusName}
          </p>
        </li>
      ))}
    </ul>
  );
}

function InfoCard({
  title,
  rows,
}: {
  title: string;
  rows: [string, string][];
}) {
  return (
    <article className="rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">{title}</h2>
      <dl className="mt-3 space-y-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt>{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

export default function EmployeeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading employee...</p>}>
      <EmployeeDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
