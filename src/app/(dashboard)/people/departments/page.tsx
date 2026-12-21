import { Suspense } from "react";
import {
  DepartmentActiveToggle,
  DepartmentCreateForm,
  DepartmentEditForm,
} from "@/components/employees/department-forms";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listDepartments } from "@/db/queries/departments";
import { listEmployeeOptions } from "@/db/queries/employees";
import { canManageEmployees } from "@/lib/employee-access";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { requirePageAccess } from "@/lib/page-access";

async function DepartmentsContent({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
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
  const editId = (await searchParams).edit;
  const editing =
    typeof editId === "string"
      ? departments.find((department) => department.id === editId)
      : undefined;
  const headOptions = heads.map((head) => ({
    id: head.id,
    label: `${employeeDisplayName(head)} (${head.employeeCode})`,
  }));

  return (
    <section className="space-y-6">
      <PageHeader
        title="Departments"
        description="Create and maintain departments and department heads."
      />
      {canManage ? <DepartmentCreateForm heads={headOptions} /> : null}
      {canManage && editing ? (
        <DepartmentEditForm
          departmentId={editing.id}
          heads={headOptions}
          defaults={{
            name: editing.name,
            description: editing.description ?? "",
            headEmployeeId: editing.headEmployeeId ?? "",
          }}
        />
      ) : null}
      {departments.length === 0 ? (
        <EmptyState
          title="No departments yet"
          description="Create a department to start organizing employees."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-border text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Head</th>
                <th className="px-4 py-3 font-medium">Status</th>
                {canManage ? <th className="px-4 py-3 font-medium">Actions</th> : null}
              </tr>
            </thead>
            <tbody>
              {departments.map((department) => (
                <tr key={department.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium">{department.name}</p>
                    <p className="text-muted-foreground">
                      {department.description ?? "No description"}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    {department.headFirstName
                      ? `${department.headFirstName} ${department.headLastName}`
                      : "Unassigned"}
                  </td>
                  <td className="px-4 py-3">
                    {department.isActive ? "Active" : "Inactive"}
                  </td>
                  {canManage ? (
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <a
                          href={`/people/departments?edit=${department.id}`}
                          className="rounded-lg border border-border px-3 py-1.5 text-sm"
                        >
                          Edit
                        </a>
                        <DepartmentActiveToggle
                          departmentId={department.id}
                          isActive={department.isActive}
                        />
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function DepartmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading departments...</p>}>
      <DepartmentsContent searchParams={searchParams} />
    </Suspense>
  );
}
