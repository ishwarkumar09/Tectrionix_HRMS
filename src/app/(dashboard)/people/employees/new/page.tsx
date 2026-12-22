import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { EmployeeForm } from "@/components/employees/employee-form";
import { buttonClassName } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listActiveDepartments } from "@/db/queries/departments";
import { listActiveDesignations } from "@/db/queries/designations";
import { listEmployeeOptions } from "@/db/queries/employees";
import { listActiveOrgOptions } from "@/db/queries/org-structure";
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

  const [departments, designations, managers, org] = await Promise.all([
    listActiveDepartments(),
    listActiveDesignations(),
    listEmployeeOptions(),
    listActiveOrgOptions(),
  ]);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Add employee"
        description="Create the employee record and provision a login."
        actions={
          <Link href="/people/employees" className={buttonClassName({ variant: "secondary" })}>
            Cancel
          </Link>
        }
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
        legalEntities={org.entities.map((item) => ({ id: item.id, label: item.name }))}
        offices={org.offices.map((item) => ({ id: item.id, label: item.name }))}
        businessUnits={org.units.map((item) => ({ id: item.id, label: item.name }))}
        costCenters={org.centers.map((item) => ({ id: item.id, label: item.name }))}
        jobGrades={org.grades.map((item) => ({ id: item.id, label: item.name }))}
        jobLevels={org.levels.map((item) => ({ id: item.id, label: item.name }))}
      />
    </section>
  );
}

export default function NewEmployeePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewEmployeeContent />
    </Suspense>
  );
}
