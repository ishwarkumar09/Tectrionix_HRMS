import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  DepartmentActiveToggle,
  DepartmentCreateForm,
  DepartmentEditForm,
} from "@/components/employees/department-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { activeLabel } from "@/lib/status-labels";
import { listDepartments } from "@/db/queries/departments";
import { listEmployeeOptions } from "@/db/queries/employees";
import { canManageEmployees } from "@/lib/employee-access";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { requirePageAccess } from "@/lib/page-access";

async function DepartmentsContent() {
  const access = await requirePageAccess(["employees.manage", "employees.read_all"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view departments."
        />
      </section>
    );
  }

  const departments = await listDepartments();
  const canManage = canManageEmployees(access.user);
  const heads = canManage ? await listEmployeeOptions() : [];
  const headOptions = heads.map((head) => ({
    id: head.id,
    label: `${employeeDisplayName(head)} (${head.employeeCode})`,
  }));

  return (
    <section className="space-y-6">
      <PageHeader
        title="Departments"
        description="Create and maintain departments and department heads."
        actions={
          canManage ? (
            <DepartmentCreateForm
              heads={headOptions}
              parents={departments.map((item) => ({ id: item.id, label: item.name }))}
            />
          ) : null
        }
      />
      <DataTable
        tableId="departments"
        rows={departments}
        getRowKey={(row) => row.id}
        emptyTitle="No departments yet"
        emptyDescription="Create a department to start organizing employees."
        emptyAction={
          canManage ? (
            <DepartmentCreateForm
              heads={headOptions}
              parents={departments.map((item) => ({ id: item.id, label: item.name }))}
            />
          ) : null
        }
        searchPlaceholder="Search departments"
        columns={[
          {
            key: "name",
            header: "Department",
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
            key: "head",
            header: "Head",
            render: (row) =>
              row.headFirstName ? `${row.headFirstName} ${row.headLastName}` : "Unassigned",
            searchValue: (row) => `${row.headFirstName ?? ""} ${row.headLastName ?? ""}`,
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{activeLabel(row.isActive)}</Badge>,
            sortValue: (row) => (row.isActive ? 1 : 0),
          },
          ...(canManage
            ? [
                {
                  key: "actions",
                  header: "Actions",
                  sortable: false,
                  render: (row: (typeof departments)[number]) => (
                    <div className="flex gap-2">
                      <DepartmentEditForm
                        departmentId={row.id}
                        heads={headOptions}
                        parents={departments.map((item) => ({
                          id: item.id,
                          label: item.name,
                        }))}
                        defaults={{
                          name: row.name,
                          description: row.description ?? "",
                          headEmployeeId: row.headEmployeeId ?? "",
                          parentDepartmentId: row.parentDepartmentId ?? "",
                        }}
                      />
                      <DepartmentActiveToggle departmentId={row.id} isActive={row.isActive} />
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

export default function DepartmentsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DepartmentsContent />
    </Suspense>
  );
}
