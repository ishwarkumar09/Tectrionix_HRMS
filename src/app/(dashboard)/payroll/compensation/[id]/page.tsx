import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ComponentCreateForm } from "@/components/payroll/payroll-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import {
  getCompensationStructure,
  listCompensationComponents,
} from "@/db/queries/payroll";
import { formatMoney } from "@/lib/money";
import { payrollStatusLabel } from "@/lib/payroll-constants";
import { requirePageAccess } from "@/lib/page-access";

async function StructureDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["compensation.manage"]);
  const { id } = await params;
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

  const structure = await getCompensationStructure(id);
  if (!structure) {
    return (
      <section className="space-y-6">
        <PageHeader title="Structure not found" />
        <EmptyState title="Missing record" description="This compensation structure is no longer available." />
      </section>
    );
  }

  const components = await listCompensationComponents(structure.id);

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Payroll"
        title={structure.name}
        description={structure.description ?? "Add earning and deduction components used in payroll preview."}
        actions={
          <Link href="/payroll/compensation" className="text-sm underline-offset-4 hover:underline">
            Back to compensation
          </Link>
        }
      />
      <ComponentCreateForm structureId={structure.id} />
      <DataTable
        tableId="payroll-components"
        rows={components}
        getRowKey={(row) => row.id}
        emptyTitle="No components yet"
        emptyDescription="If a structure has no components, payroll uses monthly gross as a single earning."
        columns={[
          { key: "code", header: "Code", render: (row) => row.code },
          { key: "name", header: "Name", render: (row) => row.name },
          { key: "kind", header: "Kind", render: (row) => <Badge>{payrollStatusLabel(row.kind)}</Badge> },
          {
            key: "calc",
            header: "Calculation",
            render: (row) =>
              row.calcType === "FIXED"
                ? formatMoney(row.amount)
                : `${row.percent ?? "0"}% of ${row.baseComponentCode ?? "GROSS"}`,
          },
          { key: "order", header: "Order", render: (row) => row.sortOrder },
        ]}
      />
    </section>
  );
}

export default function CompensationStructurePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <StructureDetailContent params={params} />
    </Suspense>
  );
}
