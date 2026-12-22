import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { listPayslips } from "@/db/queries/payroll";
import { formatDateTime, formatMonth } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { payrollStatusLabel } from "@/lib/payroll-constants";
import { requirePageAccess } from "@/lib/page-access";

async function MyPayslipsContent() {
  const access = await requirePageAccess(["payroll.read_self"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You can view only your own payslips." />
      </section>
    );
  }

  const employee = await getEmployeeByUserId(access.user.id);
  if (!employee) {
    return (
      <section className="space-y-6">
        <PageHeader title="My payslips" />
        <EmptyState title="No employee record" description="This account is not linked to an employee." />
      </section>
    );
  }

  const [payslips, dateFormat, timezone] = await Promise.all([
    listPayslips(employee.id),
    getOrganizationDateFormat(),
    getOrganizationTimezone(),
  ]);

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Payroll"
        title="My payslips"
        description="Payslips issued after payroll is locked. Voided payslips remain visible after a reversal."
      />
      <DataTable
        tableId="my-payslips"
        rows={payslips}
        getRowKey={(row) => row.id}
        emptyTitle="No payslips yet"
        emptyDescription="Payslips appear here after payroll is locked."
        columns={[
          {
            key: "period",
            header: "Period",
            render: (row) => (
              <Link href={`/payroll/payslips/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {formatMonth(`${row.year}-${String(row.month).padStart(2, "0")}`)}
              </Link>
            ),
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

export default function MyPayslipsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyPayslipsContent />
    </Suspense>
  );
}
