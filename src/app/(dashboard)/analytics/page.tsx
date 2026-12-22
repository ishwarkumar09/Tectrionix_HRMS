import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiCard } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import { loadExecutiveMetrics } from "@/db/queries/automation";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { formatMoney } from "@/lib/money";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function AnalyticsContent() {
  const access = await requirePageAccess(["analytics.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Executive analytics are limited to authorized roles." />
      </section>
    );
  }
  const viewer = await getEmployeeByUserId(access.user.id);
  const links = await listManagerLinks();
  const visible = visibleEmployeeIds(access.user, viewer?.id ?? null, links);
  const includePayroll =
    hasPermission(access.user, "payroll.read") && hasPermission(access.user, "employees.view_financial");
  const metrics = await loadExecutiveMetrics({
    employeeIds: visible ? [...visible] : null,
    includePayroll,
    includeGender: hasPermission(access.user, "employees.view_sensitive"),
  });
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Analytics"
        title="Executive dashboard"
        description="Live workforce metrics from stored HR records. Payroll cost appears only with financial access. Gender groups stay hidden until each group has at least 3 people."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Total employees" value={metrics.total} />
        <KpiCard label="Active employees" value={metrics.active} />
        <KpiCard label="New hires this year" value={metrics.newHires} />
        <KpiCard label="Exits" value={metrics.exits} />
        <KpiCard label="Headcount growth" value={metrics.headcountGrowth} />
        <KpiCard label="Attendance rate" value={`${metrics.attendanceRate}%`} />
        <KpiCard label="Absenteeism" value={`${metrics.absenteeism}%`} />
        <KpiCard label="Approved leave days" value={metrics.leaveUtilization} />
        <KpiCard
          label="Payroll cost"
          value={metrics.payrollCost ? formatMoney(metrics.payrollCost) : "Restricted"}
          description={metrics.payrollCost ? "Sum of issued payslip net amounts" : "Requires payroll and financial access"}
        />
        <KpiCard label="Average tenure" value={`${metrics.averageTenureDays} days`} />
        <KpiCard label="Open positions" value={metrics.openPositions} />
        <KpiCard label="Hiring postings" value={metrics.pipeline} />
        <KpiCard label="Review completion" value={`${metrics.reviewCompletion}%`} />
        <KpiCard label="Training completion" value={`${metrics.trainingCompletion}%`} />
        <KpiCard label="Survey responses" value={metrics.engagementResponses} />
        <KpiCard label="Attrition" value={`${metrics.attrition}%`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-border bg-card p-4">
          <h2 className="font-semibold">Department distribution</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {metrics.departmentDistribution.map((row) => (
              <li key={row.name} className="flex justify-between gap-3">
                <span>{row.name}</span>
                <span>{row.count}</span>
              </li>
            ))}
          </ul>
        </article>
        <article className="rounded-2xl border border-border bg-card p-4">
          <h2 className="font-semibold">Gender distribution</h2>
          {metrics.genderDistribution ? (
            <ul className="mt-3 space-y-2 text-sm">
              {metrics.genderDistribution.map((row) => (
                <li key={row.name} className="flex justify-between gap-3">
                  <span>{row.name}</span>
                  <span>{row.count}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              Hidden until privacy thresholds are met or sensitive profile access is missing.
            </p>
          )}
        </article>
      </div>
    </section>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AnalyticsContent />
    </Suspense>
  );
}
