import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  BenefitEnrollForm,
  BenefitPlanCreateForm,
  EndEnrollmentButton,
} from "@/components/payroll/payroll-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listEmployeeOptions } from "@/db/queries/employees";
import { listBenefitEnrollments, listBenefitPlans } from "@/db/queries/payroll";
import { formatDate } from "@/lib/format";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { formatMoney } from "@/lib/money";
import { getOrganizationDateFormat } from "@/lib/organization";
import { payrollStatusLabel } from "@/lib/payroll-constants";
import { requirePageAccess } from "@/lib/page-access";
import { organizationEffectiveDate } from "@/services/employees/history";

async function BenefitsContent() {
  const access = await requirePageAccess(["benefits.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Benefit administration is limited to authorized roles." />
      </section>
    );
  }

  const [plans, enrollments, employees, dateFormat, today] = await Promise.all([
    listBenefitPlans(),
    listBenefitEnrollments(),
    listEmployeeOptions(),
    getOrganizationDateFormat(),
    organizationEffectiveDate(),
  ]);

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Payroll"
        title="Benefits"
        description="Create benefit plans and enroll employees. Employee contributions are deducted in payroll."
        actions={<BenefitPlanCreateForm />}
      />
      <BenefitEnrollForm
        today={today}
        employees={employees.map((row) => ({
          id: row.id,
          label: `${employeeDisplayName(row)} · ${row.employeeCode}`,
        }))}
        plans={plans.filter((row) => row.isActive).map((row) => ({ id: row.id, label: row.name }))}
      />
      <DataTable
        tableId="payroll-benefit-plans"
        rows={plans}
        getRowKey={(row) => row.id}
        emptyTitle="No benefit plans"
        emptyDescription="Create a plan with employee and employer contributions."
        columns={[
          { key: "name", header: "Plan", render: (row) => row.name, searchValue: (row) => row.name },
          {
            key: "employee",
            header: "Employee contribution",
            align: "right",
            render: (row) => formatMoney(row.employeeContribution),
          },
          {
            key: "employer",
            header: "Employer contribution",
            align: "right",
            render: (row) => formatMoney(row.employerContribution),
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{row.isActive ? "Active" : "Inactive"}</Badge>,
          },
        ]}
      />
      <DataTable
        tableId="payroll-benefit-enrollments"
        rows={enrollments}
        getRowKey={(row) => row.id}
        emptyTitle="No enrollments"
        emptyDescription="Enroll an employee in an active plan."
        columns={[
          {
            key: "employee",
            header: "Employee",
            render: (row) => `${row.firstName} ${row.lastName} · ${row.employeeCode}`,
            searchValue: (row) => `${row.firstName} ${row.lastName} ${row.employeeCode} ${row.planName}`,
          },
          { key: "plan", header: "Plan", render: (row) => row.planName },
          {
            key: "started",
            header: "Started",
            render: (row) => formatDate(row.startedOn, dateFormat),
          },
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
          {
            key: "actions",
            header: "Actions",
            render: (row) => (row.status === "ACTIVE" ? <EndEnrollmentButton enrollmentId={row.id} /> : "—"),
          },
        ]}
      />
    </section>
  );
}

export default function BenefitsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BenefitsContent />
    </Suspense>
  );
}
