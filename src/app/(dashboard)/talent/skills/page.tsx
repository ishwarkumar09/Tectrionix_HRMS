import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { SkillAssessForm, SkillCreateForm } from "@/components/talent/talent-forms";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listEmployeeOptions } from "@/db/queries/employees";
import { listSkills } from "@/db/queries/talent";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { requirePageAccess } from "@/lib/page-access";

async function SkillsContent() {
  const access = await requirePageAccess(["skills.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="The skills catalog is limited to HR." />
      </section>
    );
  }
  const [skills, employees] = await Promise.all([listSkills(), listEmployeeOptions()]);
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Performance and Development"
        title="Skills inventory"
        description="Maintain the skills catalog and record assessments. Gaps stay separate from payroll and attendance."
      />
      <SkillCreateForm />
      <SkillAssessForm
        employees={employees.map((employee) => ({
          id: employee.id,
          label: employeeDisplayName(employee),
        }))}
        skills={skills.map((skill) => ({ id: skill.id, label: skill.name }))}
      />
      <DataTable
        tableId="talent-skills"
        rows={skills}
        getRowKey={(row) => row.id}
        emptyTitle="No skills"
        emptyDescription="Add skills used for inventory and development plans."
        columns={[
          { key: "name", header: "Skill", render: (row) => row.name, searchValue: (row) => row.name },
          { key: "category", header: "Category", render: (row) => row.category },
          { key: "description", header: "Description", render: (row) => row.description ?? "—" },
        ]}
      />
      <p className="text-sm text-muted-foreground">
        Employees can also self-assess from My skills. Assessments stay on the employee learning record.
      </p>
    </section>
  );
}

export default function SkillsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SkillsContent />
    </Suspense>
  );
}
