import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { StatutoryRuleForm } from "@/components/payroll/payroll-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listStatutoryRules } from "@/db/queries/payroll";
import { formatDate } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { getOrganizationDateFormat } from "@/lib/organization";
import { payrollStatusLabel } from "@/lib/payroll-constants";
import { requirePageAccess } from "@/lib/page-access";
import { organizationEffectiveDate } from "@/services/employees/history";

async function StatutoryContent() {
  const access = await requirePageAccess(["statutory.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Statutory rules are limited to authorized payroll roles." />
      </section>
    );
  }

  const [rules, dateFormat, today] = await Promise.all([
    listStatutoryRules(),
    getOrganizationDateFormat(),
    organizationEffectiveDate(),
  ]);

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Payroll"
        title="Statutory rules"
        description="Save versioned contribution rules. Payroll preview uses the latest effective version and never applies built-in rates."
      />
      <StatutoryRuleForm today={today} />
      <DataTable
        tableId="payroll-statutory"
        rows={rules}
        getRowKey={(row) => row.id}
        emptyTitle="No statutory rules"
        emptyDescription="Add a rule with the rates and ceilings that apply to this organization."
        columns={[
          { key: "code", header: "Code", render: (row) => row.code, searchValue: (row) => `${row.code} ${row.name}` },
          { key: "name", header: "Name", render: (row) => row.name },
          { key: "jurisdiction", header: "Jurisdiction", render: (row) => row.jurisdiction },
          { key: "version", header: "Version", render: (row) => row.version },
          {
            key: "from",
            header: "Effective from",
            render: (row) => formatDate(row.effectiveFrom, dateFormat),
          },
          {
            key: "method",
            header: "Method",
            render: (row) => payrollStatusLabel(row.config.method),
          },
          {
            key: "employee",
            header: "Employee",
            render: (row) =>
              row.config.method === "FIXED"
                ? formatMoney(row.config.fixedAmount)
                : `${row.config.employeePercent ?? "0"}%`,
          },
          {
            key: "employer",
            header: "Employer",
            render: (row) => (row.config.employerPercent ? `${row.config.employerPercent}%` : "—"),
          },
          {
            key: "ceiling",
            header: "Ceiling",
            render: (row) => (row.config.wageCeiling ? formatMoney(row.config.wageCeiling) : "—"),
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{row.isActive ? "Active" : "Inactive"}</Badge>,
          },
        ]}
      />
    </section>
  );
}

export default function StatutoryPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <StatutoryContent />
    </Suspense>
  );
}
