import { Suspense } from "react";
import Link from "next/link";
import {
  AttendancePolicyAssignForm,
  AttendancePolicyForm,
} from "@/components/attendance/policy-forms";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import {
  getAttendancePolicyById,
  listAttendancePolicies,
  listPolicyAssignments,
} from "@/db/queries/attendance";
import { listActiveDepartments } from "@/db/queries/departments";
import { listEmployeeOptions } from "@/db/queries/employees";
import {
  normalizeBreakPolicy,
  normalizeWeekOffDays,
} from "@/lib/attendance-break-policy";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { listSupportedTimeZones } from "@/lib/organization-format";
import { requirePageAccess } from "@/lib/page-access";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

async function AttendancePoliciesContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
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

  const editId = (await searchParams).edit;
  const selectedId = Array.isArray(editId) ? editId[0] : editId;
  const [policies, assignments, employees, departments, selected] = await Promise.all([
    listAttendancePolicies(),
    listPolicyAssignments(),
    listEmployeeOptions(),
    listActiveDepartments(),
    selectedId ? getAttendancePolicyById(selectedId) : Promise.resolve(null),
  ]);
  const timeZones = listSupportedTimeZones(policies.map((policy) => policy.timezone));
  const breakPolicy = selected ? normalizeBreakPolicy(selected.breakPolicy) : null;

  return (
    <section className="space-y-6">
      <PageHeader
        title="Attendance Policies"
        description="Configure work hours, breaks, week offs, and employee or department assignments."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <AttendancePolicyForm
          timeZones={timeZones}
          policyId={selected?.id}
          defaults={
            selected && breakPolicy
              ? {
                  name: selected.name,
                  timezone: selected.timezone,
                  workStartTime: selected.workStartTime.slice(0, 5),
                  workEndTime: selected.workEndTime.slice(0, 5),
                  gracePeriodMinutes: selected.gracePeriodMinutes,
                  requiredWorkMinutes: selected.requiredWorkMinutes,
                  halfDayThresholdMinutes: selected.halfDayThresholdMinutes,
                  weekOffDays: normalizeWeekOffDays(selected.weekOffDays),
                  requireEndBreakBeforeCheckout:
                    breakPolicy.requireEndBreakBeforeCheckout,
                  unpaidBreakTypes: breakPolicy.unpaidBreakTypes,
                  maxBreakMinutes: breakPolicy.maxBreakMinutes,
                  allowRemoteAttendance: selected.allowRemoteAttendance,
                  isDefault: selected.isDefault,
                }
              : undefined
          }
        />
        <AttendancePolicyAssignForm
          policies={policies.map((policy) => ({ id: policy.id, name: policy.name }))}
          employees={employees.map((employee) => ({
            id: employee.id,
            label: `${employee.employeeCode} · ${employeeDisplayName(employee)}`,
          }))}
          departments={departments}
        />
      </div>
      <ul className="space-y-3">
        {policies.map((policy) => (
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
                {policy.workEndTime.slice(0, 5)} · {policy.requiredWorkMinutes} min
              </p>
            </div>
            <Link href={`/attendance/policies?edit=${policy.id}`} className="underline">
              Edit
            </Link>
          </li>
        ))}
      </ul>
      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium text-muted">Current assignments</h2>
        {assignments.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No policy assignments yet.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {assignments.map((assignment) => (
              <li key={assignment.id}>
                {assignment.employeeCode} · {assignment.firstName} {assignment.lastName} →{" "}
                {assignment.policyName} ({assignment.effectiveFrom}
                {assignment.effectiveTo ? ` to ${assignment.effectiveTo}` : ""})
              </li>
            ))}
          </ul>
        )}
      </article>
    </section>
  );
}

export default function AttendancePoliciesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading policies...</p>}>
      <AttendancePoliciesContent searchParams={searchParams} />
    </Suspense>
  );
}
