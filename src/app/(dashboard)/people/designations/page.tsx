import { Suspense } from "react";
import {
  DesignationActiveToggle,
  DesignationCreateForm,
  DesignationEditForm,
} from "@/components/employees/designation-forms";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listActiveDepartments } from "@/db/queries/departments";
import { listDesignations } from "@/db/queries/designations";
import { canManageEmployees } from "@/lib/employee-access";
import { requirePageAccess } from "@/lib/page-access";

async function DesignationsContent({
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
          description="You do not have permission to view designations."
        />
      </section>
    );
  }

  const designations = await listDesignations();
  const canManage = canManageEmployees(access.user);
  const departments = canManage ? await listActiveDepartments() : [];
  const editId = (await searchParams).edit;
  const editing =
    typeof editId === "string"
      ? designations.find((designation) => designation.id === editId)
      : undefined;
  const departmentOptions = departments.map((department) => ({
    id: department.id,
    label: department.name,
  }));

  return (
    <section className="space-y-6">
      <PageHeader
        title="Designations"
        description="Create and maintain job designations."
      />
      {canManage ? <DesignationCreateForm departments={departmentOptions} /> : null}
      {canManage && editing ? (
        <DesignationEditForm
          designationId={editing.id}
          departments={departmentOptions}
          defaults={{
            name: editing.name,
            description: editing.description ?? "",
            departmentId: editing.departmentId ?? "",
          }}
        />
      ) : null}
      {designations.length === 0 ? (
        <EmptyState
          title="No designations yet"
          description="Create a designation to assign job titles to employees."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-border text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Department</th>
                <th className="px-4 py-3 font-medium">Status</th>
                {canManage ? <th className="px-4 py-3 font-medium">Actions</th> : null}
              </tr>
            </thead>
            <tbody>
              {designations.map((designation) => (
                <tr key={designation.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium">{designation.name}</p>
                    <p className="text-muted-foreground">
                      {designation.description ?? "No description"}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    {designation.departmentName ?? "All departments"}
                  </td>
                  <td className="px-4 py-3">
                    {designation.isActive ? "Active" : "Inactive"}
                  </td>
                  {canManage ? (
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <a
                          href={`/people/designations?edit=${designation.id}`}
                          className="rounded-lg border border-border px-3 py-1.5 text-sm"
                        >
                          Edit
                        </a>
                        <DesignationActiveToggle
                          designationId={designation.id}
                          isActive={designation.isActive}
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

export default function DesignationsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading designations...</p>}>
      <DesignationsContent searchParams={searchParams} />
    </Suspense>
  );
}
