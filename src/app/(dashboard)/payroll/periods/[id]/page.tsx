import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { PayrollPeriodActions } from "@/components/payroll/payroll-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getPayrollPeriod, listPayrollItems } from "@/db/queries/payroll";
import { formatDate, formatMonth } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { getOrganizationDateFormat } from "@/lib/organization";
import { payrollStatusLabel } from "@/lib/payroll-constants";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function PeriodDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["payroll.read", "payroll.manage"]);
  const { id } = await params;
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Payroll periods are limited to authorized payroll roles." />
      </section>
    );
  }

  const period = await getPayrollPeriod(id);
  if (!period) {
    return (
      <section className="space-y-6">
        <PageHeader title="Period not found" />
        <EmptyState title="Missing record" description="This payroll period is no longer available." />
      </section>
    );
  }

  const [items, dateFormat] = await Promise.all([
    listPayrollItems(period.id),
    getOrganizationDateFormat(),
  ]);
  const canManage = hasPermission(access.user, "payroll.manage");
  const month = `${period.year}-${String(period.month).padStart(2, "0")}`;

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Payroll"
        title={formatMonth(month)}
        description={`${formatDate(period.startDate, dateFormat)} – ${formatDate(period.endDate, dateFormat)}. Approved overtime stays unpaid. Unpaid leave reduces gross pay.`}
        actions={
          <Link href="/payroll/periods" className="text-sm underline-offset-4 hover:underline">
            Back to periods
          </Link>
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <Badge tone={period.status === "LOCKED" ? "strong" : period.status === "REVERSED" ? "danger" : "neutral"}>
          {payrollStatusLabel(period.status)}
        </Badge>
        {period.notes ? <p className="text-sm text-muted-foreground">{period.notes}</p> : null}
      </div>
      {canManage ? <PayrollPeriodActions periodId={period.id} status={period.status} /> : null}
      <DataTable
        tableId="payroll-period-items"
        rows={items}
        getRowKey={(row) => row.id}
        emptyTitle="No preview yet"
        emptyDescription="Preview payroll after compensation is assigned. Employees without an active structure are skipped."
        columns={[
          {
            key: "employee",
            header: "Employee",
            render: (row) => `${row.firstName} ${row.lastName} · ${row.employeeCode}`,
            searchValue: (row) => `${row.firstName} ${row.lastName} ${row.employeeCode}`,
          },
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
            key: "lop",
            header: "LOP days",
            align: "right",
            render: (row) => row.lopDays,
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

export default function PayrollPeriodDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PeriodDetailContent params={params} />
    </Suspense>
  );
}
