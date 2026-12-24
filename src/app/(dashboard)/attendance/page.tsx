import { Suspense } from "react";
import { AttendanceControls } from "@/components/attendance/attendance-controls";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { listAttendanceRecords, listTeamAttendanceForDate } from "@/db/queries/attendance";
import { getEmployeeByUserId } from "@/db/queries/employees";
import {
  attendanceStatusLabel,
  formatWorkedMinutes,
} from "@/lib/attendance";
import { getLocalWorkDate } from "@/lib/dates";
import { formatDate, formatDateTime } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";
import { getAttendanceSnapshot } from "@/services/attendance";

async function AttendanceContent() {
  const access = await requirePageAccess();
  if (!access.allowed) {
    return null;
  }

  const [timezone, dateFormat, snapshot, employee] = await Promise.all([
    getOrganizationTimezone(),
    getOrganizationDateFormat(),
    getAttendanceSnapshot(access.user.id),
    getEmployeeByUserId(access.user.id),
  ]);
  const today = getLocalWorkDate(new Date(), timezone);
  const canSeeTeam = hasPermission(access.user, "employees.read_all") ||
    hasPermission(access.user, "employees.manage");
  const [history, team] = await Promise.all([
    employee ? listAttendanceRecords(employee.id) : Promise.resolve([]),
    canSeeTeam ? listTeamAttendanceForDate(today) : Promise.resolve([]),
  ]);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Attendance"
        description="Check in when you start work and check out when you finish."
        actions={snapshot ? <AttendanceControls checkedIn={snapshot.checkedIn} /> : null}
      />
      {!snapshot ? (
        <EmptyState
          title="No employee profile"
          description="Ask an administrator to link your account before you can check in."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          <article className="rounded-2xl border border-border bg-card p-5">
            <h2 className="text-sm font-medium text-muted">Today</h2>
            <p className="mt-2 text-lg font-semibold">
              {attendanceStatusLabel(snapshot.status, snapshot.checkedIn)}
            </p>
          </article>
          <article className="rounded-2xl border border-border bg-card p-5">
            <h2 className="text-sm font-medium text-muted">Check in</h2>
            <p className="mt-2 text-sm">
              {snapshot.checkInAt
                ? formatDateTime(snapshot.checkInAt, timezone, dateFormat)
                : "Not yet"}
            </p>
          </article>
          <article className="rounded-2xl border border-border bg-card p-5">
            <h2 className="text-sm font-medium text-muted">Worked</h2>
            <p className="mt-2 text-sm">{formatWorkedMinutes(snapshot.totalWorkedMinutes)}</p>
          </article>
        </div>
      )}
      <DataTable
        tableId="my-attendance"
        rows={history}
        getRowKey={(row) => row.id}
        emptyTitle="No attendance yet"
        emptyDescription="Check in to start today's attendance record."
        searchPlaceholder="Search date or status"
        columns={[
          {
            key: "date",
            header: "Date",
            render: (row) => formatDate(row.workDate, dateFormat),
            searchValue: (row) => row.workDate,
            sortValue: (row) => row.workDate,
          },
          {
            key: "status",
            header: "Status",
            render: (row) =>
              attendanceStatusLabel(
                row.status,
                Boolean(row.firstCheckInAt && !row.lastCheckOutAt),
              ),
            searchValue: (row) => row.status,
          },
          {
            key: "in",
            header: "Check in",
            render: (row) =>
              row.firstCheckInAt
                ? formatDateTime(row.firstCheckInAt, timezone, dateFormat)
                : "—",
          },
          {
            key: "out",
            header: "Check out",
            render: (row) =>
              row.lastCheckOutAt
                ? formatDateTime(row.lastCheckOutAt, timezone, dateFormat)
                : "—",
          },
          {
            key: "worked",
            header: "Worked",
            render: (row) => formatWorkedMinutes(row.totalWorkedMinutes),
            sortValue: (row) => row.totalWorkedMinutes,
          },
        ]}
      />
      {canSeeTeam ? (
        <article className="space-y-3">
          <h2 className="text-sm font-medium text-muted">Team today</h2>
          <DataTable
            tableId="team-attendance"
            rows={team}
            getRowKey={(row) => row.employeeId}
            emptyTitle="No members"
            emptyDescription="Add members to see team attendance."
            searchPlaceholder="Search member"
            columns={[
              {
                key: "name",
                header: "Member",
                hideable: false,
                render: (row) => row.name,
                searchValue: (row) => `${row.name} ${row.employeeCode}`,
                sortValue: (row) => row.name,
              },
              {
                key: "status",
                header: "Status",
                render: (row) => attendanceStatusLabel(row.status, row.checkedIn),
                searchValue: (row) => attendanceStatusLabel(row.status, row.checkedIn),
              },
              {
                key: "in",
                header: "Check in",
                render: (row) =>
                  row.firstCheckInAt
                    ? formatDateTime(row.firstCheckInAt, timezone, dateFormat)
                    : "—",
              },
              {
                key: "out",
                header: "Check out",
                render: (row) =>
                  row.lastCheckOutAt
                    ? formatDateTime(row.lastCheckOutAt, timezone, dateFormat)
                    : "—",
              },
              {
                key: "worked",
                header: "Worked",
                render: (row) => formatWorkedMinutes(row.totalWorkedMinutes),
              },
            ]}
          />
        </article>
      ) : null}
    </section>
  );
}

export default function AttendancePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AttendanceContent />
    </Suspense>
  );
}
