import { Suspense } from "react";
import { EmployeeForm } from "@/components/employees/employee-form";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listDepartments } from "@/db/queries/departments";
import { listDesignations } from "@/db/queries/designations";
import { getEmployeeRecord, listEmployeeOptions } from "@/db/queries/employees";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { requirePageAccess } from "@/lib/page-access";

async function EditEmployeeContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const access = await requirePageAccess(["employees.manage"]);
  const { id } = await params;

  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="Only HR and administrators can edit employment records."
        />
      </section>
    );
  }

  const employee = await getEmployeeRecord(id);
  if (!employee) {
    return (
      <section className="space-y-6">
        <PageHeader title="Employee not found" />
        <EmptyState
          title="No employee record"
          description="This employee does not exist."
        />
      </section>
    );
  }

  const [departments, designations, managers] = await Promise.all([
    listDepartments(),
    listDesignations(),
    listEmployeeOptions(),
  ]);

  return (
    <section className="space-y-6">
      <PageHeader
        title={`Edit ${employeeDisplayName(employee)}`}
        description="Update employment details and reporting lines."
      />
      <EmployeeForm
        mode="edit"
        employeeId={employee.id}
        departments={departments
          .filter((item) => item.isActive || item.id === employee.departmentId)
          .map((item) => ({ id: item.id, label: item.name }))}
        designations={designations
          .filter((item) => item.isActive || item.id === employee.designationId)
          .map((item) => ({ id: item.id, label: item.name }))}
        managers={managers
          .filter((item) => item.id !== employee.id)
          .map((item) => ({
            id: item.id,
            label: `${employeeDisplayName(item)} (${item.employeeCode})`,
          }))}
        defaults={{
          firstName: employee.firstName,
          lastName: employee.lastName,
          workEmail: employee.workEmail,
          phone: employee.phone ?? "",
          employeeCode: employee.employeeCode,
          departmentId: employee.departmentId ?? "",
          designationId: employee.designationId ?? "",
          managerId: employee.managerId ?? "",
          joiningDate: employee.joiningDate,
          employmentType: employee.employmentType,
          employmentStatus: employee.employmentStatus,
          workLocation: employee.workLocation,
        }}
      />
    </section>
  );
}

export default function EditEmployeePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading employee...</p>}>
      <EditEmployeeContent params={params} />
    </Suspense>
  );
}
