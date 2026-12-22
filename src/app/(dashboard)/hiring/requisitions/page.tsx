import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { RequisitionCreateForm, RequisitionStatusForm } from "@/components/hiring/hiring-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listActiveDepartments } from "@/db/queries/departments";
import { listActiveDesignations } from "@/db/queries/designations";
import { listEmployeeOptions } from "@/db/queries/employees";
import { listRequisitions } from "@/db/queries/hiring";
import { hiringStatusLabel } from "@/lib/hiring-constants";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";
import { employmentTypeLabel } from "@/lib/status-labels";

async function RequisitionsContent() {
  const access = await requirePageAccess(["hiring.read", "hiring.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Hiring records are limited to authorized roles." />
      </section>
    );
  }

  const canManage = hasPermission(access.user, "hiring.manage");
  const [rows, departments, designations, employees] = await Promise.all([
    listRequisitions(),
    listActiveDepartments(),
    listActiveDesignations(),
    listEmployeeOptions(),
  ]);

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Hiring"
        title="Job requisitions"
        description="Request and approve headcount before a posting is opened."
        actions={
          canManage ? (
            <RequisitionCreateForm
              departments={departments.map((row) => ({ id: row.id, label: row.name }))}
              designations={designations.map((row) => ({ id: row.id, label: row.name }))}
              managers={employees.map((row) => ({
                id: row.id,
                label: `${row.employeeCode} · ${employeeDisplayName(row)}`,
              }))}
            />
          ) : null
        }
      />
      <DataTable
        tableId="hiring-requisitions"
        rows={rows}
        getRowKey={(row) => row.id}
        emptyTitle="No requisitions yet"
        emptyDescription="Create a requisition to start hiring."
        columns={[
          {
            key: "title",
            header: "Title",
            render: (row) => (
              <Link href={`/hiring/requisitions/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {row.title}
              </Link>
            ),
            searchValue: (row) => row.title,
          },
          { key: "department", header: "Department", render: (row) => row.departmentName ?? "—" },
          { key: "openings", header: "Openings", render: (row) => row.openings },
          { key: "type", header: "Type", render: (row) => employmentTypeLabel(row.employmentType) },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{hiringStatusLabel(row.status)}</Badge>,
          },
          {
            key: "actions",
            header: "Review",
            render: (row) =>
              canManage ? <RequisitionStatusForm requisitionId={row.id} status={row.status} /> : "—",
          },
        ]}
      />
    </section>
  );
}

export default function RequisitionsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RequisitionsContent />
    </Suspense>
  );
}
