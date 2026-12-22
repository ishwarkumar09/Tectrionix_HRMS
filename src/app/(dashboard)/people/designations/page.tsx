import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  DesignationActiveToggle,
  DesignationCreateForm,
  DesignationEditForm,
} from "@/components/employees/designation-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { activeLabel } from "@/lib/status-labels";
import { listActiveDepartments } from "@/db/queries/departments";
import { listDesignations } from "@/db/queries/designations";
import { canManageEmployees } from "@/lib/employee-access";
import { requirePageAccess } from "@/lib/page-access";

async function DesignationsContent() {
  const access = await requirePageAccess(["employees.manage", "employees.read_all"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view designations."
        />
      </section>
    );
  }

  const designations = await listDesignations();
  const canManage = canManageEmployees(access.user);
  const departments = canManage ? await listActiveDepartments() : [];
  const departmentOptions = departments.map((department) => ({
    id: department.id,
    label: department.name,
  }));

  return (
    <section className="space-y-6">
      <PageHeader
        title="Designations"
        description="Create and maintain job designations."
        actions={canManage ? <DesignationCreateForm departments={departmentOptions} /> : null}
      />
      <DataTable
        tableId="designations"
        rows={designations}
        getRowKey={(row) => row.id}
        emptyTitle="No designations yet"
        emptyDescription="Create a designation to assign job titles to employees."
        emptyAction={canManage ? <DesignationCreateForm departments={departmentOptions} /> : null}
        searchPlaceholder="Search designations"
        columns={[
          {
            key: "name",
            header: "Designation",
            hideable: false,
            render: (row) => (
              <div>
                <p className="font-medium">{row.name}</p>
                <p className="text-muted-foreground">{row.description ?? "No description"}</p>
              </div>
            ),
            searchValue: (row) => `${row.name} ${row.description ?? ""}`,
            sortValue: (row) => row.name,
          },
          {
            key: "department",
            header: "Department",
            render: (row) => row.departmentName ?? "All departments",
            searchValue: (row) => row.departmentName ?? "",
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{activeLabel(row.isActive)}</Badge>,
          },
          ...(canManage
            ? [
                {
                  key: "actions",
                  header: "Actions",
                  sortable: false,
                  render: (row: (typeof designations)[number]) => (
                    <div className="flex gap-2">
                      <DesignationEditForm
                        designationId={row.id}
                        departments={departmentOptions}
                        defaults={{
                          name: row.name,
                          description: row.description ?? "",
                          departmentId: row.departmentId ?? "",
                        }}
                      />
                      <DesignationActiveToggle designationId={row.id} isActive={row.isActive} />
                    </div>
                  ),
                },
              ]
            : []),
        ]}
      />
    </section>
  );
}

export default function DesignationsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DesignationsContent />
    </Suspense>
  );
}
