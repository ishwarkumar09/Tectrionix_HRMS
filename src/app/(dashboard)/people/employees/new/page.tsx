import { Suspense } from "react";
import { EmployeeForm } from "@/components/employees/employee-form";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listActiveDepartments } from "@/db/queries/departments";
import { listActiveDesignations } from "@/db/queries/designations";
import { listEmployeeOptions } from "@/db/queries/employees";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { requirePageAccess } from "@/lib/page-access";

async function NewEmployeeContent() {
  const access = await requirePageAccess(["employees.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="Only HR and administrators can create employees."
        />
      </section>
    );
  }

  const [departments, designations, managers] = await Promise.all([
    listActiveDepartments(),
    listActiveDesignations(),
    listEmployeeOptions(),
  ]);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Add employee"
        description="Create the employee record and provision a login."
      />
      <EmployeeForm
        mode="create"
        departments={departments.map((item) => ({ id: item.id, label: item.name }))}
        designations={designations.map((item) => ({
          id: item.id,
          label: item.name,
        }))}
        managers={managers.map((item) => ({
          id: item.id,
          label: `${employeeDisplayName(item)} (${item.employeeCode})`,
        }))}
      />
    </section>
  );
}

export default function NewEmployeePage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading form...</p>}>
      <NewEmployeeContent />
    </Suspense>
  );
}
