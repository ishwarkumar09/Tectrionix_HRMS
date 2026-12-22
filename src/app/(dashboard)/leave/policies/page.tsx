import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  HolidayDeleteButton,
  HolidayForm,
  LeavePolicyEditButton,
  LeavePolicyForm,
  LeaveTypeForm,
} from "@/components/leave/leave-admin-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import {
  LeaveAdjustForm,
  LeaveBlackoutDeleteButton,
  LeaveBlackoutForm,
} from "@/components/workforce/workforce-forms";
import { listActiveDepartments } from "@/db/queries/departments";
import { listEmployeeOptions } from "@/db/queries/employees";
import {
  listHolidays,
  listLeaveBlackouts,
  listLeavePolicies,
  listLeaveTypes,
} from "@/db/queries/leave";
import { listOffices } from "@/db/queries/org-structure";
import { formatDate } from "@/lib/format";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import { currentLeaveYear } from "@/lib/leave-constants";
import { hasPermission } from "@/lib/permission-check";
import { accrualTypeLabel } from "@/lib/status-labels";
import { requirePageAccess } from "@/lib/page-access";

async function LeavePoliciesContent() {
  const access = await requirePageAccess(["leave.manage_policy"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="Only HR and administrators can manage leave policies."
        />
      </section>
    );
  }

  const dateFormat = await getOrganizationDateFormat();
  const timezone = await getOrganizationTimezone();
  const year = currentLeaveYear(getLocalWorkDate(new Date(), timezone));
  const [types, policies, holidays, departments, offices, blackouts, employees] = await Promise.all([
    listLeaveTypes(),
    listLeavePolicies(),
    listHolidays(),
    listActiveDepartments(),
    listOffices(),
    listLeaveBlackouts(),
    listEmployeeOptions(),
  ]);
  const policyOptions = policies.map((policy) => ({ id: policy.id, label: policy.name }));
  const employeeOptions = employees.map((employee) => ({
    id: employee.id,
    label: `${employee.employeeCode} · ${employeeDisplayName(employee)}`,
  }));

  return (
    <section className="space-y-6">
      <PageHeader
        title="Leave Policies"
        description="Configure leave types, allowances, notice, sandwich rules, approval levels, holidays, and blackout dates."
        actions={
          <>
            <LeaveTypeForm />
            <HolidayForm
              departments={departments}
              offices={offices.map((office) => ({ id: office.id, name: office.name }))}
            />
            <LeavePolicyForm types={types.map((type) => ({ id: type.id, name: type.name }))} />
          </>
        }
      />
      <DataTable
        tableId="leave-types"
        rows={types}
        getRowKey={(row) => row.id}
        emptyTitle="No leave types yet"
        emptyDescription="Create a leave type to start configuring policies."
        searchPlaceholder="Search leave types"
        columns={[
          { key: "name", header: "Name", hideable: false, render: (row) => row.name, searchValue: (row) => row.name },
          { key: "code", header: "Code", render: (row) => row.code, searchValue: (row) => row.code },
          { key: "paid", header: "Pay", render: (row) => <Badge>{row.isPaid ? "Paid" : "Unpaid"}</Badge> },
        ]}
      />
      <DataTable
        tableId="leave-policies"
        rows={policies}
        getRowKey={(row) => row.id}
        emptyTitle="No leave policies yet"
        emptyDescription="Create a policy to allocate leave balances."
        searchPlaceholder="Search policies"
        columns={[
          { key: "name", header: "Policy", hideable: false, render: (row) => row.name, searchValue: (row) => row.name },
          { key: "type", header: "Leave type", render: (row) => row.leaveTypeName, searchValue: (row) => row.leaveTypeName },
          { key: "allowance", header: "Allowance", align: "right", render: (row) => `${Number(row.annualAllowance)} days` },
          { key: "accrual", header: "Accrual", render: (row) => accrualTypeLabel(row.accrualType) },
          { key: "notice", header: "Notice", render: (row) => `${row.minNoticeDays} days` },
          { key: "levels", header: "Approvals", render: (row) => (row.approvalLevels > 1 ? "Manager then HR" : "Manager") },
          {
            key: "actions",
            header: "Actions",
            sortable: false,
            render: (row) => (
              <LeavePolicyEditButton
                policy={row}
                types={types.map((type) => ({ id: type.id, name: type.name }))}
              />
            ),
          },
        ]}
      />
      <DataTable
        tableId="leave-holidays"
        rows={holidays}
        getRowKey={(row) => row.id}
        emptyTitle="No holidays configured"
        emptyDescription="Add holidays so leave duration and calendars stay accurate."
        searchPlaceholder="Search holidays"
        columns={[
          { key: "date", header: "Date", render: (row) => formatDate(row.holidayDate, dateFormat), sortValue: (row) => row.holidayDate },
          { key: "name", header: "Holiday", hideable: false, render: (row) => row.name, searchValue: (row) => row.name },
          { key: "optional", header: "Type", render: (row) => (row.isOptional ? "Optional" : "Mandatory") },
          { key: "scope", header: "Scope", render: (row) => row.scope },
          { key: "actions", header: "Actions", sortable: false, render: (row) => <HolidayDeleteButton holidayId={row.id} /> },
        ]}
      />
      {hasPermission(access.user, "leave.adjust") ? (
        <LeaveAdjustForm employees={employeeOptions} policies={policyOptions} year={year} />
      ) : null}
      <LeaveBlackoutForm policies={policyOptions} />
      <DataTable
        tableId="leave-blackouts"
        rows={blackouts}
        getRowKey={(row) => row.id}
        emptyTitle="No blackout dates"
        emptyDescription="Add blackout periods when leave cannot be requested."
        searchPlaceholder="Search blackouts"
        columns={[
          {
            key: "dates",
            header: "Dates",
            hideable: false,
            render: (row) => `${formatDate(row.startDate, dateFormat)} – ${formatDate(row.endDate, dateFormat)}`,
            sortValue: (row) => row.startDate,
          },
          { key: "reason", header: "Reason", render: (row) => row.reason, searchValue: (row) => row.reason },
          {
            key: "actions",
            header: "Actions",
            sortable: false,
            render: (row) => <LeaveBlackoutDeleteButton blackoutId={row.id} />,
          },
        ]}
      />
    </section>
  );
}

export default function LeavePoliciesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LeavePoliciesContent />
    </Suspense>
  );
}
