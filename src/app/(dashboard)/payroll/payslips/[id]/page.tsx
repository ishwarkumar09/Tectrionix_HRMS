import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { getPayslip, listPayslipLines } from "@/db/queries/payroll";
import { formatDate, formatDateTime, formatMonth } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { payrollStatusLabel } from "@/lib/payroll-constants";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function PayslipDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["payroll.read_self", "payroll.read"]);
  const { id } = await params;
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Payslips are limited to the employee or authorized payroll roles." />
      </section>
    );
  }

  const payslip = await getPayslip(id);
  if (!payslip) {
    return (
      <section className="space-y-6">
        <PageHeader title="Payslip not found" />
        <EmptyState title="Missing record" description="This payslip is no longer available." />
      </section>
    );
  }

  const viewer = await getEmployeeByUserId(access.user.id);
  const canReadAll = hasPermission(access.user, "payroll.read");
  if (!canReadAll && viewer?.id !== payslip.employeeId) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You can open only your own payslip." />
      </section>
    );
  }

  const [lines, dateFormat, timezone] = await Promise.all([
    listPayslipLines(payslip.id),
    getOrganizationDateFormat(),
    getOrganizationTimezone(),
  ]);
  const earnings = lines.filter((line) => line.kind === "EARNING" || line.kind === "REIMBURSEMENT");
  const deductions = lines.filter((line) => line.kind === "DEDUCTION");
  const employer = lines.filter((line) => line.kind === "EMPLOYER");

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Payroll"
        title={`${payslip.firstName} ${payslip.lastName}`}
        description={`${payslip.employeeCode} · ${formatMonth(`${payslip.year}-${String(payslip.month).padStart(2, "0")}`)}`}
        actions={
          <Link
            href={canReadAll ? "/payroll/payslips" : "/payroll/my-payslips"}
            className="text-sm underline-offset-4 hover:underline"
          >
            Back to payslips
          </Link>
        }
      />
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">
              {formatDate(payslip.startDate, dateFormat)} – {formatDate(payslip.endDate, dateFormat)}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Issued {formatDateTime(payslip.issuedAt, timezone, dateFormat)}
            </p>
          </div>
          <Badge tone={payslip.status === "ISSUED" ? "strong" : "danger"}>
            {payrollStatusLabel(payslip.status)}
          </Badge>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">Gross</p>
            <p className="mt-1 font-semibold">{formatMoney(payslip.grossAmount)}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">Deductions</p>
            <p className="mt-1 font-semibold">{formatMoney(payslip.deductionAmount)}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">Reimbursements</p>
            <p className="mt-1 font-semibold">{formatMoney(payslip.reimbursementAmount)}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">Net pay</p>
            <p className="mt-1 font-semibold">{formatMoney(payslip.netAmount)}</p>
          </div>
        </div>
        {Number(payslip.lopDays) > 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">Unpaid leave days: {payslip.lopDays}</p>
        ) : null}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Earnings and reimbursements</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {earnings.map((line) => (
              <li key={line.id} className="flex justify-between gap-3">
                <span>{line.name}</span>
                <span>{formatMoney(line.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Deductions</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {deductions.length === 0 ? (
              <li className="text-muted-foreground">No deductions</li>
            ) : (
              deductions.map((line) => (
                <li key={line.id} className="flex justify-between gap-3">
                  <span>{line.name}</span>
                  <span>{formatMoney(line.amount)}</span>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>
      {employer.length > 0 ? (
        <div className="rounded-2xl border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">Employer contributions</h2>
          <p className="mt-1 text-sm text-muted-foreground">These amounts are recorded for reporting and are not deducted from net pay.</p>
          <ul className="mt-3 space-y-2 text-sm">
            {employer.map((line) => (
              <li key={line.id} className="flex justify-between gap-3">
                <span>{line.name}</span>
                <span>{formatMoney(line.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

export default function PayslipDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PayslipDetailContent params={params} />
    </Suspense>
  );
}
