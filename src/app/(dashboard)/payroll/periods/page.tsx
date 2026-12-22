import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { PayrollPeriodCreateForm } from "@/components/payroll/payroll-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listPayrollPeriods } from "@/db/queries/payroll";
import { formatDate, formatMonth } from "@/lib/format";
import { getOrganizationDateFormat } from "@/lib/organization";
import { payrollStatusLabel } from "@/lib/payroll-constants";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";
import { organizationEffectiveDate } from "@/services/employees/history";

function periodMonth(year: number, month: number) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

async function PeriodsContent() {
  const access = await requirePageAccess(["payroll.read", "payroll.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Payroll periods are limited to authorized payroll roles." />
      </section>
    );
  }

  const canManage = hasPermission(access.user, "payroll.manage");
  const [periods, dateFormat, today] = await Promise.all([
    listPayrollPeriods(),
    getOrganizationDateFormat(),
    organizationEffectiveDate(),
  ]);
  const year = Number(today.slice(0, 4));

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Payroll"
        title="Payroll periods"
        description="Open a month, preview calculations, submit for approval, then lock and issue payslips."
      />
      {canManage ? <PayrollPeriodCreateForm year={year} /> : null}
      <DataTable
        tableId="payroll-periods"
        rows={periods}
        getRowKey={(row) => row.id}
        emptyTitle="No payroll periods"
        emptyDescription="Create a period for the month you want to process."
        columns={[
          {
            key: "period",
            header: "Period",
            render: (row) => (
              <Link
                href={`/payroll/periods/${row.id}`}
                className="font-medium underline-offset-4 hover:underline"
              >
                {formatMonth(periodMonth(row.year, row.month))}
              </Link>
            ),
            searchValue: (row) => formatMonth(periodMonth(row.year, row.month)),
          },
          {
            key: "range",
            header: "Dates",
            render: (row) =>
              `${formatDate(row.startDate, dateFormat)} – ${formatDate(row.endDate, dateFormat)}`,
          },
          {
            key: "status",
            header: "Status",
            render: (row) => (
              <Badge tone={row.status === "LOCKED" ? "strong" : row.status === "REVERSED" ? "danger" : "neutral"}>
                {payrollStatusLabel(row.status)}
              </Badge>
            ),
          },
          { key: "notes", header: "Notes", render: (row) => row.notes ?? "—" },
        ]}
      />
    </section>
  );
}

export default function PayrollPeriodsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PeriodsContent />
    </Suspense>
  );
}
