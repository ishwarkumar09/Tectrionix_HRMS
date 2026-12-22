import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listPayrollItems, listPayrollPeriods } from "@/db/queries/payroll";
import { formatMonth } from "@/lib/format";
import { addMoney, formatMoney } from "@/lib/money";
import { payrollStatusLabel } from "@/lib/payroll-constants";
import { requirePageAccess } from "@/lib/page-access";

async function PayrollReportsContent() {
  const access = await requirePageAccess(["payroll.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Payroll reports are limited to authorized payroll roles." />
      </section>
    );
  }

  const periods = await listPayrollPeriods();
  const rows = await Promise.all(
    periods.map(async (period) => {
      const items = await listPayrollItems(period.id);
      return {
        id: period.id,
        year: period.year,
        month: period.month,
        status: period.status,
        employeeCount: items.length,
        grossAmount: items.reduce((sum, item) => addMoney(sum, item.grossAmount), "0.00"),
        deductionAmount: items.reduce((sum, item) => addMoney(sum, item.deductionAmount), "0.00"),
        reimbursementAmount: items.reduce((sum, item) => addMoney(sum, item.reimbursementAmount), "0.00"),
        netAmount: items.reduce((sum, item) => addMoney(sum, item.netAmount), "0.00"),
      };
    }),
  );

  const locked = rows.filter((row) => row.status === "LOCKED");
  const lockedNet = locked.reduce((sum, row) => addMoney(sum, row.netAmount), "0.00");

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Payroll"
        title="Payroll reports"
        description="Period totals from previewed or locked payroll. Amounts use stored payroll items, not estimates."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs uppercase tracking-wide text-muted">Periods</p>
          <p className="mt-2 text-lg font-semibold">{rows.length}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs uppercase tracking-wide text-muted">Locked periods</p>
          <p className="mt-2 text-lg font-semibold">{locked.length}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs uppercase tracking-wide text-muted">Locked net pay</p>
          <p className="mt-2 text-lg font-semibold">{formatMoney(lockedNet)}</p>
        </div>
      </div>
      <DataTable
        tableId="payroll-reports"
        rows={rows}
        getRowKey={(row) => row.id}
        emptyTitle="No payroll totals"
        emptyDescription="Create and preview a payroll period to see totals here."
        columns={[
          {
            key: "period",
            header: "Period",
            render: (row) => (
              <Link href={`/payroll/periods/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {formatMonth(`${row.year}-${String(row.month).padStart(2, "0")}`)}
              </Link>
            ),
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{payrollStatusLabel(row.status)}</Badge>,
          },
          { key: "count", header: "Employees", align: "right", render: (row) => row.employeeCount },
          {
            key: "gross",
            header: "Gross",
            align: "right",
            render: (row) => formatMoney(row.grossAmount),
          },
          {
            key: "deductions",
            header: "Deductions",
            align: "right",
            render: (row) => formatMoney(row.deductionAmount),
          },
          {
            key: "reimburse",
            header: "Reimbursements",
            align: "right",
            render: (row) => formatMoney(row.reimbursementAmount),
          },
          {
            key: "net",
            header: "Net pay",
            align: "right",
            render: (row) => formatMoney(row.netAmount),
          },
        ]}
      />
    </section>
  );
}

export default function PayrollReportsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PayrollReportsContent />
    </Suspense>
  );
}
