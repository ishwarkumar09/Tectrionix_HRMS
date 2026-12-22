import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listPayslips } from "@/db/queries/payroll";
import { formatDateTime, formatMonth } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { payrollStatusLabel } from "@/lib/payroll-constants";
import { requirePageAccess } from "@/lib/page-access";

async function PayslipsContent() {
  const access = await requirePageAccess(["payroll.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Organization payslips are limited to authorized payroll roles." />
      </section>
    );
  }

  const [payslips, dateFormat, timezone] = await Promise.all([
    listPayslips(),
    getOrganizationDateFormat(),
    getOrganizationTimezone(),
  ]);

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Payroll"
        title="Payslips"
        description="Issued payslips for locked payroll periods. Reversed periods void their payslips."
      />
      <DataTable
        tableId="payroll-payslips"
        rows={payslips}
        getRowKey={(row) => row.id}
        emptyTitle="No payslips issued"
        emptyDescription="Lock an approved payroll period to issue payslips."
        columns={[
          {
            key: "employee",
            header: "Employee",
            render: (row) => (
              <Link href={`/payroll/payslips/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {row.firstName} {row.lastName} · {row.employeeCode}
              </Link>
            ),
            searchValue: (row) => `${row.firstName} ${row.lastName} ${row.employeeCode}`,
          },
          {
            key: "period",
            header: "Period",
            render: (row) => formatMonth(`${row.year}-${String(row.month).padStart(2, "0")}`),
          },
          {
            key: "net",
            header: "Net pay",
            align: "right",
            render: (row) => formatMoney(row.netAmount),
          },
          {
            key: "issued",
            header: "Issued",
            render: (row) => formatDateTime(row.issuedAt, timezone, dateFormat),
          },
          {
            key: "status",
            header: "Status",
            render: (row) => (
              <Badge tone={row.status === "ISSUED" ? "strong" : "danger"}>
                {payrollStatusLabel(row.status)}
              </Badge>
            ),
          },
        ]}
      />
    </section>
  );
}

export default function PayslipsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PayslipsContent />
    </Suspense>
  );
}
