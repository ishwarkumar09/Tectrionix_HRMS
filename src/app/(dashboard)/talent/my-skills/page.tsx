import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { SkillAssessForm } from "@/components/talent/talent-forms";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { listEmployeeSkills, listSkills } from "@/db/queries/talent";
import { requirePageAccess } from "@/lib/page-access";

async function MySkillsContent() {
  const access = await requirePageAccess(["skills.read_self"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view skills." />
      </section>
    );
  }
  const employee = await getEmployeeByUserId(access.user.id);
  const skills = await listSkills();
  const assessed = employee ? await listEmployeeSkills(employee.id) : [];
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Performance and Development"
        title="My skills"
        description="Self-assess skills on a 1–5 scale. Managers and HR can also record assessments."
      />
      <SkillAssessForm skills={skills.map((skill) => ({ id: skill.id, label: skill.name }))} />
      <DataTable
        tableId="talent-my-skills"
        rows={assessed}
        getRowKey={(row) => row.id}
        emptyTitle="No assessments"
        emptyDescription="Record a skill level to start the inventory."
        columns={[
          { key: "skill", header: "Skill", render: (row) => row.skillName },
          { key: "category", header: "Category", render: (row) => row.category },
          { key: "level", header: "Level", render: (row) => row.level },
        ]}
      />
    </section>
  );
}

export default function MySkillsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MySkillsContent />
    </Suspense>
  );
}
