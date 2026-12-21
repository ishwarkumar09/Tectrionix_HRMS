import { Suspense } from "react";
import {
  HolidayDeleteButton,
  HolidayForm,
  LeavePolicyForm,
  LeaveTypeForm,
} from "@/components/leave/leave-admin-forms";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listActiveDepartments } from "@/db/queries/departments";
import { listHolidays, listLeavePolicies, listLeaveTypes } from "@/db/queries/leave";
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

  const [types, policies, holidays, departments] = await Promise.all([
    listLeaveTypes(),
    listLeavePolicies(),
    listHolidays(),
    listActiveDepartments(),
  ]);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Leave Policies"
        description="Configure leave types, allowances, approval rules, and holidays."
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <LeaveTypeForm />
        <LeavePolicyForm types={types.map((type) => ({ id: type.id, name: type.name }))} />
        <HolidayForm departments={departments} />
      </div>
      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium text-muted">Leave types</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {types.map((type) => (
            <li key={type.id}>
              {type.name} · {type.code} · {type.isPaid ? "Paid" : "Unpaid"}
            </li>
          ))}
        </ul>
      </article>
      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium text-muted">Policies</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {policies.map((policy) => (
            <li key={policy.id}>
              {policy.name} · {policy.leaveTypeName} · {Number(policy.annualAllowance)} days ·{" "}
              {policy.accrualType}
            </li>
          ))}
        </ul>
      </article>
      <article className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium text-muted">Holidays</h2>
        {holidays.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No holidays configured.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {holidays.map((holiday) => (
              <li key={holiday.id} className="flex justify-between gap-3">
                <span>
                  {holiday.holidayDate} · {holiday.name}
                </span>
                <HolidayDeleteButton holidayId={holiday.id} />
              </li>
            ))}
          </ul>
        )}
      </article>
    </section>
  );
}

export default function LeavePoliciesPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading leave policies...</p>}>
      <LeavePoliciesContent />
    </Suspense>
  );
}
