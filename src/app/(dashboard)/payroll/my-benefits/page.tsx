import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { listBenefitEnrollments } from "@/db/queries/payroll";
import { formatDate } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { getOrganizationDateFormat } from "@/lib/organization";
import { payrollStatusLabel } from "@/lib/payroll-constants";
import { requirePageAccess } from "@/lib/page-access";

async function MyBenefitsContent() {
  const access = await requirePageAccess(["benefits.read_self"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You can view only your own benefit enrollments." />
      </section>
    );
  }

  const employee = await getEmployeeByUserId(access.user.id);
  if (!employee) {
    return (
      <section className="space-y-6">
        <PageHeader title="My benefits" />
        <EmptyState title="No employee record" description="This account is not linked to an employee." />
      </section>
    );
  }

  const [enrollments, dateFormat] = await Promise.all([
    listBenefitEnrollments(employee.id),
    getOrganizationDateFormat(),
  ]);

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Payroll"
        title="My benefits"
        description="Plans you are enrolled in, including the contribution deducted from payroll."
      />
      <DataTable
        tableId="my-benefits"
        rows={enrollments}
        getRowKey={(row) => row.id}
        emptyTitle="No benefit enrollments"
        emptyDescription="HR enrolls employees in benefit plans from the Benefits page."
        columns={[
          { key: "plan", header: "Plan", render: (row) => row.planName },
          {
            key: "employee",
            header: "Your contribution",
            align: "right",
            render: (row) => formatMoney(row.employeeContribution),
          },
          {
            key: "employer",
            header: "Employer contribution",
            align: "right",
            render: (row) => formatMoney(row.employerContribution),
          },
          { key: "started", header: "Started", render: (row) => formatDate(row.startedOn, dateFormat) },
          {
            key: "ended",
            header: "Ended",
            render: (row) => (row.endedOn ? formatDate(row.endedOn, dateFormat) : "—"),
          },
          {
            key: "status",
            header: "Status",
            render: (row) => (
              <Badge tone={row.status === "ACTIVE" ? "strong" : "neutral"}>
                {payrollStatusLabel(row.status)}
              </Badge>
            ),
          },
        ]}
      />
    </section>
  );
}

export default function MyBenefitsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyBenefitsContent />
    </Suspense>
  );
}
