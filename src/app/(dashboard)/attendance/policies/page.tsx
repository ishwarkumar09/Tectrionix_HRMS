import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  AttendancePolicyAssignForm,
  AttendancePolicyForm,
} from "@/components/attendance/policy-forms";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import {
  listAttendancePolicies,
  listPolicyAssignments,
} from "@/db/queries/attendance";
import { listActiveDepartments } from "@/db/queries/departments";
import { listEmployeeOptions } from "@/db/queries/employees";
import {
  normalizeBreakPolicy,
  normalizeWeekOffDays,
} from "@/lib/attendance-break-policy";
import { formatDate, formatDurationMinutes } from "@/lib/format";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { getOrganizationDateFormat } from "@/lib/organization";
import { listSupportedTimeZones } from "@/lib/organization-format";
import { requirePageAccess } from "@/lib/page-access";

async function AttendancePoliciesContent() {
  const access = await requirePageAccess(["attendance.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="Only HR and administrators can manage attendance policies."
        />
      </section>
    );
  }

  const [policies, assignments, employees, departments] = await Promise.all([
    listAttendancePolicies(),
    listPolicyAssignments(),
    listEmployeeOptions(),
    listActiveDepartments(),
  ]);
  const dateFormat = await getOrganizationDateFormat();
  const timeZones = listSupportedTimeZones(policies.map((policy) => policy.timezone));

  return (
    <section className="space-y-6">
      <PageHeader
        title="Attendance Policies"
        description="Configure work hours, overtime, flexible or overnight shifts, IP allowlists, and employee or department assignments."
        actions={
          <>
            <AttendancePolicyAssignForm
              policies={policies.map((policy) => ({ id: policy.id, name: policy.name }))}
              employees={employees.map((employee) => ({
                id: employee.id,
                label: `${employee.employeeCode} · ${employeeDisplayName(employee)}`,
              }))}
              departments={departments}
            />
            <AttendancePolicyForm timeZones={timeZones} />
          </>
        }
      />
      <ul className="space-y-3">
        {policies.map((policy) => {
          const breakPolicy = normalizeBreakPolicy(policy.breakPolicy);
          return (
            <li
              key={policy.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 text-sm"
            >
              <div>
                <p className="font-medium">
                  {policy.name}
                  {policy.isDefault ? " · Default" : ""}
                </p>
                <p className="text-muted-foreground">
                  {policy.timezone} · {policy.workStartTime.slice(0, 5)}–
                  {policy.workEndTime.slice(0, 5)} · {formatDurationMinutes(policy.requiredWorkMinutes)}
                  {policy.overtimeEnabled ? " · Overtime on" : ""}
                  {policy.flexibleSchedule ? " · Flexible" : ""}
                  {policy.crossesMidnight ? " · Overnight" : ""}
                </p>
              </div>
              <AttendancePolicyForm
                timeZones={timeZones}
                policyId={policy.id}
                defaults={{
                  name: policy.name,
                  timezone: policy.timezone,
                  workStartTime: policy.workStartTime.slice(0, 5),
                  workEndTime: policy.workEndTime.slice(0, 5),
                  gracePeriodMinutes: policy.gracePeriodMinutes,
                  requiredWorkMinutes: policy.requiredWorkMinutes,
                  halfDayThresholdMinutes: policy.halfDayThresholdMinutes,
                  weekOffDays: normalizeWeekOffDays(policy.weekOffDays),
                  requireEndBreakBeforeCheckout:
                    breakPolicy.requireEndBreakBeforeCheckout,
                  unpaidBreakTypes: breakPolicy.unpaidBreakTypes,
                  maxBreakMinutes: breakPolicy.maxBreakMinutes,
                  allowRemoteAttendance: policy.allowRemoteAttendance,
                  overtimeEnabled: policy.overtimeEnabled,
                  overtimeAfterMinutes: policy.overtimeAfterMinutes,
                  minOvertimeMinutes: policy.minOvertimeMinutes,
                  overtimeRequiresApproval: policy.overtimeRequiresApproval,
                  flexibleSchedule: policy.flexibleSchedule,
                  crossesMidnight: policy.crossesMidnight,
                  correctionApprovalLevels: policy.correctionApprovalLevels,
                  requireCorrectionAttachment: policy.requireCorrectionAttachment,
                  allowedIpCidrs: policy.allowedIpCidrs ?? [],
                  isDefault: policy.isDefault,
                }}
              />
            </li>
          );
        })}
      </ul>
      <DataTable
        tableId="attendance-policy-assignments"
        rows={assignments}
        getRowKey={(row) => row.id}
        emptyTitle="No policy assignments yet"
        emptyDescription="Assign a policy to an employee or department to see it here."
        searchPlaceholder="Search assignments"
        columns={[
          {
            key: "employee",
            header: "Employee",
            hideable: false,
            render: (row) => `${row.firstName} ${row.lastName}`,
            searchValue: (row) => `${row.firstName} ${row.lastName} ${row.employeeCode}`,
          },
          { key: "code", header: "Code", render: (row) => row.employeeCode, searchValue: (row) => row.employeeCode },
          { key: "policy", header: "Policy", render: (row) => row.policyName, searchValue: (row) => row.policyName },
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

export default function AttendancePoliciesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AttendancePoliciesContent />
    </Suspense>
  );
}
