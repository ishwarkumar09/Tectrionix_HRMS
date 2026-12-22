import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { EmployeeForm } from "@/components/employees/employee-form";
import { buttonClassName } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listDepartments } from "@/db/queries/departments";
import { listDesignations } from "@/db/queries/designations";
import { getEmployeeRecord, listEmployeeOptions } from "@/db/queries/employees";
import { listActiveOrgOptions } from "@/db/queries/org-structure";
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

  const [departments, designations, managers, org] = await Promise.all([
    listDepartments(),
    listDesignations(),
    listEmployeeOptions(),
    listActiveOrgOptions(),
  ]);

  return (
    <section className="space-y-6">
      <PageHeader
        title={`Edit ${employeeDisplayName(employee)}`}
        description="Update employment details and reporting lines."
        actions={
          <Link
            href={`/people/employees/${employee.id}`}
            className={buttonClassName({ variant: "secondary" })}
          >
            Cancel
          </Link>
        }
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
        legalEntities={org.entities.map((item) => ({ id: item.id, label: item.name }))}
        offices={org.offices.map((item) => ({ id: item.id, label: item.name }))}
        businessUnits={org.units.map((item) => ({ id: item.id, label: item.name }))}
        costCenters={org.centers.map((item) => ({ id: item.id, label: item.name }))}
        jobGrades={org.grades.map((item) => ({ id: item.id, label: item.name }))}
        jobLevels={org.levels.map((item) => ({ id: item.id, label: item.name }))}
        defaults={{
          firstName: employee.firstName,
          lastName: employee.lastName,
          workEmail: employee.workEmail,
          phone: employee.phone ?? "",
          employeeCode: employee.employeeCode,
          departmentId: employee.departmentId ?? "",
          designationId: employee.designationId ?? "",
          managerId: employee.managerId ?? "",
          secondaryManagerId: employee.secondaryManagerId ?? "",
          joiningDate: employee.joiningDate,
          confirmationDate: employee.confirmationDate ?? "",
          probationEndDate: employee.probationEndDate ?? "",
          employmentType: employee.employmentType,
          employmentStatus: employee.employmentStatus,
          workLocation: employee.workLocation,
          legalEntityId: employee.legalEntityId ?? "",
          officeId: employee.officeId ?? "",
          businessUnitId: employee.businessUnitId ?? "",
          costCenterId: employee.costCenterId ?? "",
          jobGradeId: employee.jobGradeId ?? "",
          jobLevelId: employee.jobLevelId ?? "",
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
    <Suspense fallback={<PageSkeleton />}>
      <EditEmployeeContent params={params} />
    </Suspense>
  );
}
