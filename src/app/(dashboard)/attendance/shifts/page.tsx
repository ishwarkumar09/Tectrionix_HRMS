import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  ShiftActiveToggle,
  ShiftAssignForm,
  ShiftCreateForm,
} from "@/components/workforce/workforce-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listActiveDepartments } from "@/db/queries/departments";
import { getEmployeeByUserId, listEmployeeOptions, listManagerLinks } from "@/db/queries/employees";
import { listShiftAssignments, listShifts } from "@/db/queries/workforce";
import { formatDate } from "@/lib/format";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { getOrganizationDateFormat } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";
import { shiftCategoryLabel } from "@/lib/workforce-constants";
import { visibleShiftEmployeeIds } from "@/lib/workforce-access";
import { resolveEmployeeShift } from "@/services/shifts/resolve";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { getOrganizationTimezone } from "@/lib/organization";

async function ShiftsContent() {
  const access = await requirePageAccess([
    "shifts.read_self",
    "shifts.read_team",
    "shifts.manage",
  ]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view shifts."
        />
      </section>
    );
  }

  const canManage = hasPermission(access.user, "shifts.manage");
  const viewer = await getEmployeeByUserId(access.user.id);
  const links = await listManagerLinks();
  const visibleIds = visibleShiftEmployeeIds(access.user, viewer?.id ?? null, links);
  const dateFormat = await getOrganizationDateFormat();
  const timezone = await getOrganizationTimezone();
  const today = getLocalWorkDate(new Date(), timezone);
  const [shifts, assignments, employees, departments, todayShift] = await Promise.all([
    listShifts(),
    listShiftAssignments(),
    canManage ? listEmployeeOptions() : Promise.resolve([]),
    canManage ? listActiveDepartments() : Promise.resolve([]),
    viewer ? resolveEmployeeShift(viewer.id, today) : Promise.resolve(null),
  ]);
  const visibleAssignments = assignments.filter((row) => {
    if (!visibleIds) {
      return true;
    }
    if (row.employeeId) {
      return visibleIds.has(row.employeeId);
    }
    return Boolean(row.departmentId && viewer?.departmentId === row.departmentId);
  });

  return (
    <section className="space-y-6">
      <PageHeader
        title="Shifts"
        description="Review assigned hours, week offs, and staffing. Changing a shift does not rewrite attendance or approved leave."
        actions={canManage ? <ShiftCreateForm /> : null}
      />
      {todayShift ? (
        <article className="rounded-2xl border border-border bg-card p-4 text-sm">
          <p className="font-medium">Today&apos;s shift</p>
          <p className="mt-1 text-muted-foreground">
            {todayShift.name} · {todayShift.startTime.slice(0, 5)}–{todayShift.endTime.slice(0, 5)}
            {todayShift.crossesMidnight ? " · Overnight" : ""}
          </p>
        </article>
      ) : (
        <article className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
          No shift is assigned for today. Attendance uses the assigned policy hours.
        </article>
      )}
      {canManage ? (
        <ShiftAssignForm
          shifts={shifts
            .filter((shift) => shift.isActive)
            .map((shift) => ({ id: shift.id, label: `${shift.code} · ${shift.name}` }))}
          employees={employees.map((employee) => ({
            id: employee.id,
            label: `${employee.employeeCode} · ${employeeDisplayName(employee)}`,
          }))}
          departments={departments.map((department) => ({
            id: department.id,
            label: department.name,
          }))}
        />
      ) : null}
      <DataTable
        tableId="shifts"
        rows={canManage ? shifts : shifts.filter((shift) => shift.isActive)}
        getRowKey={(row) => row.id}
        emptyTitle="No shifts yet"
        emptyDescription="Create a shift before assigning people or publishing a roster."
        searchPlaceholder="Search shifts"
        columns={[
          { key: "name", header: "Shift", hideable: false, render: (row) => row.name, searchValue: (row) => `${row.name} ${row.code}` },
          { key: "code", header: "Code", render: (row) => row.code, searchValue: (row) => row.code },
          { key: "category", header: "Category", render: (row) => shiftCategoryLabel(row.category) },
          {
            key: "hours",
            header: "Hours",
            render: (row) => `${row.startTime.slice(0, 5)}–${row.endTime.slice(0, 5)}${row.crossesMidnight ? " +1" : ""}`,
          },
          { key: "status", header: "Status", render: (row) => <Badge>{row.isActive ? "Active" : "Inactive"}</Badge> },
          ...(canManage
            ? [
                {
                  key: "actions",
                  header: "Actions",
                  sortable: false,
                  render: (row: (typeof shifts)[number]) => (
                    <ShiftActiveToggle shiftId={row.id} isActive={row.isActive} />
                  ),
                },
              ]
            : []),
        ]}
      />
      <DataTable
        tableId="shift-assignments"
        rows={visibleAssignments}
        getRowKey={(row) => row.id}
        emptyTitle="No shift assignments"
        emptyDescription="Assign a shift to an employee or department to override policy hours."
        searchPlaceholder="Search assignments"
        columns={[
          {
            key: "target",
            header: "Assigned to",
            hideable: false,
            render: (row) =>
              row.employeeId
                ? `${row.firstName} ${row.lastName}`
                : (row.departmentName ?? "Department"),
            searchValue: (row) =>
              `${row.firstName ?? ""} ${row.lastName ?? ""} ${row.departmentName ?? ""} ${row.shiftName}`,
          },
          { key: "shift", header: "Shift", render: (row) => `${row.shiftCode} · ${row.shiftName}` },
          {
            key: "from",
            header: "Effective from",
            render: (row) => formatDate(row.effectiveFrom, dateFormat),
            sortValue: (row) => row.effectiveFrom,
          },
          {
            key: "to",
            header: "Effective to",
            render: (row) => (row.effectiveTo ? formatDate(row.effectiveTo, dateFormat) : "Open"),
          },
        ]}
      />
    </section>
  );
}

export default function ShiftsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ShiftsContent />
    </Suspense>
  );
}
