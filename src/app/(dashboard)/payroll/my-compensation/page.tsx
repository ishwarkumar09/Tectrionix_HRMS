import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import {
  getActiveCompensation,
  getCompensationStructure,
  listCompensationComponents,
  listCompensationHistory,
} from "@/db/queries/payroll";
import { formatDate } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { getOrganizationDateFormat } from "@/lib/organization";
import { payrollStatusLabel } from "@/lib/payroll-constants";
import { requirePageAccess } from "@/lib/page-access";

async function MyCompensationContent() {
  const access = await requirePageAccess(["compensation.read_self"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You can view only your own compensation." />
      </section>
    );
  }

  const employee = await getEmployeeByUserId(access.user.id);
  if (!employee) {
    return (
      <section className="space-y-6">
        <PageHeader title="My compensation" />
        <EmptyState
          title="No employee record"
          description="This account is not linked to an employee, so compensation cannot be shown."
        />
      </section>
    );
  }

  const [active, history, dateFormat] = await Promise.all([
    getActiveCompensation(employee.id),
    listCompensationHistory(employee.id),
    getOrganizationDateFormat(),
  ]);
  const structure = active ? await getCompensationStructure(active.structureId) : null;
  const components = active ? await listCompensationComponents(active.structureId) : [];

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Payroll"
        title="My compensation"
        description="Your current salary structure and the history of previous assignments."
      />
      {active ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs uppercase tracking-wide text-muted">Structure</p>
            <p className="mt-2 text-lg font-semibold">{structure?.name ?? "Assigned"}</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs uppercase tracking-wide text-muted">Annual CTC</p>
            <p className="mt-2 text-lg font-semibold">{formatMoney(active.annualCtc)}</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs uppercase tracking-wide text-muted">Monthly gross</p>
            <p className="mt-2 text-lg font-semibold">{formatMoney(active.monthlyGross)}</p>
          </div>
        </div>
      ) : (
        <EmptyState
          title="No active compensation"
          description="HR has not assigned a salary structure to your record yet."
        />
      )}
      {components.length > 0 ? (
        <DataTable
          tableId="my-compensation-components"
          rows={components}
          getRowKey={(row) => row.id}
          emptyTitle="No components"
          emptyDescription="This structure uses monthly gross as a single earning."
          columns={[
            { key: "code", header: "Code", render: (row) => row.code },
            { key: "name", header: "Name", render: (row) => row.name },
            { key: "kind", header: "Kind", render: (row) => payrollStatusLabel(row.kind) },
            {
              key: "calc",
              header: "Calculation",
              render: (row) =>
                row.calcType === "FIXED"
                  ? formatMoney(row.amount)
                  : `${row.percent ?? "0"}% of ${row.baseComponentCode ?? "GROSS"}`,
            },
          ]}
        />
      ) : null}
      <DataTable
        tableId="my-compensation-history"
        rows={history}
        getRowKey={(row) => row.id}
        emptyTitle="No compensation history"
        emptyDescription="Assignments appear here after HR records them."
        columns={[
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
            header: "From",
            render: (row) => formatDate(row.effectiveFrom, dateFormat),
          },
          {
            key: "to",
            header: "To",
            render: (row) => (row.effectiveTo ? formatDate(row.effectiveTo, dateFormat) : "Current"),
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

export default function MyCompensationPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyCompensationContent />
    </Suspense>
  );
}
