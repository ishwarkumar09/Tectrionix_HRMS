import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  CompensationAssignForm,
  StructureCreateForm,
} from "@/components/payroll/payroll-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listEmployeeOptions } from "@/db/queries/employees";
import {
  listCompensationStructures,
  listEmployeeCompensations,
} from "@/db/queries/payroll";
import { formatDate } from "@/lib/format";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { formatMoney } from "@/lib/money";
import { getOrganizationDateFormat } from "@/lib/organization";
import { payrollStatusLabel } from "@/lib/payroll-constants";
import { requirePageAccess } from "@/lib/page-access";
import { organizationEffectiveDate } from "@/services/employees/history";

async function CompensationContent() {
  const access = await requirePageAccess(["compensation.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="Compensation administration is limited to authorized payroll roles."
        />
      </section>
    );
  }

  const [structures, assignments, employees, dateFormat, today] = await Promise.all([
    listCompensationStructures(),
    listEmployeeCompensations(),
    listEmployeeOptions(),
    getOrganizationDateFormat(),
    organizationEffectiveDate(),
  ]);

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Payroll"
        title="Compensation"
        description="Define salary structures, assign monthly gross, and keep a history of each change."
        actions={<StructureCreateForm />}
      />
      <CompensationAssignForm
        today={today}
        employees={employees.map((row) => ({
          id: row.id,
          label: `${employeeDisplayName(row)} · ${row.employeeCode}`,
        }))}
        structures={structures
          .filter((row) => row.isActive)
          .map((row) => ({ id: row.id, label: row.name }))}
      />
      <DataTable
        tableId="payroll-structures"
        rows={structures}
        getRowKey={(row) => row.id}
        emptyTitle="No compensation structures"
        emptyDescription="Create a structure, then add earning and deduction components."
        columns={[
          {
            key: "name",
            header: "Structure",
            render: (row) => (
              <Link
                href={`/payroll/compensation/${row.id}`}
                className="font-medium underline-offset-4 hover:underline"
              >
                {row.name}
              </Link>
            ),
            searchValue: (row) => row.name,
          },
          { key: "description", header: "Description", render: (row) => row.description ?? "—" },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{row.isActive ? "Active" : "Inactive"}</Badge>,
          },
        ]}
      />
      <DataTable
        tableId="payroll-assignments"
        rows={assignments}
        getRowKey={(row) => row.id}
        emptyTitle="No compensation assigned"
        emptyDescription="Assign a structure and monthly gross before running payroll."
        columns={[
          {
            key: "employee",
            header: "Employee",
            render: (row) => `${row.firstName} ${row.lastName} · ${row.employeeCode}`,
            searchValue: (row) => `${row.firstName} ${row.lastName} ${row.employeeCode}`,
          },
          { key: "structure", header: "Structure", render: (row) => row.structureName },
          {
            key: "ctc",
            header: "Annual CTC",
            align: "right",
            render: (row) => formatMoney(row.annualCtc),
          },
          {
            key: "gross",
            header: "Monthly gross",
            align: "right",
            render: (row) => formatMoney(row.monthlyGross),
          },
          {
            key: "from",
            header: "Effective from",
            render: (row) => formatDate(row.effectiveFrom, dateFormat),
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

export default function CompensationPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CompensationContent />
    </Suspense>
  );
}
