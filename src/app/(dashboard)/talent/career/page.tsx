import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  CareerPathCreateForm,
  DevelopmentItemCreateForm,
  DevelopmentItemDoneButton,
  DevelopmentPlanCreateForm,
} from "@/components/talent/talent-forms";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listActiveDesignations } from "@/db/queries/designations";
import { getEmployeeByUserId, listEmployeeOptions } from "@/db/queries/employees";
import {
  listCareerPaths,
  listCourses,
  listDevelopmentPlanItems,
  listDevelopmentPlans,
  listSkills,
} from "@/db/queries/talent";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { hasPermission } from "@/lib/permission-check";
import { talentStatusLabel } from "@/lib/talent-constants";
import { requirePageAccess } from "@/lib/page-access";

async function CareerContent() {
  const access = await requirePageAccess(["career.read_self", "skills.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view career development." />
      </section>
    );
  }
  const manage = hasPermission(access.user, "skills.manage");
  const viewer = await getEmployeeByUserId(access.user.id);
  const [paths, designations, plans, skills, courses, employees] = await Promise.all([
    listCareerPaths(),
    listActiveDesignations(),
    listDevelopmentPlans(manage ? undefined : viewer?.id),
    listSkills(),
    listCourses(),
    listEmployeeOptions(),
  ]);
  const plansWithItems = await Promise.all(
    plans.map(async (plan) => ({
      ...plan,
      items: await listDevelopmentPlanItems(plan.id),
    })),
  );
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Performance and Development"
        title="Career development"
        description="Career paths between designations and development plans linked to skills and courses."
      />
      {manage ? (
        <CareerPathCreateForm
          designations={designations.map((item) => ({ id: item.id, label: item.name }))}
        />
      ) : null}
      <DataTable
        tableId="talent-career-paths"
        rows={paths}
        getRowKey={(row) => row.id}
        emptyTitle="No career paths"
        emptyDescription="HR can define paths between designations."
        columns={[
          { key: "name", header: "Path", render: (row) => row.name },
          { key: "from", header: "From", render: (row) => row.fromName ?? "—" },
          { key: "to", header: "To", render: (row) => row.toName ?? "—" },
        ]}
      />
      <DevelopmentPlanCreateForm
        defaultEmployeeId={viewer?.id}
        employees={(manage ? employees : employees.filter((row) => row.id === viewer?.id)).map(
          (employee) => ({
            id: employee.id,
            label: employeeDisplayName(employee),
          }),
        )}
      />
      {plansWithItems.map((plan) => (
        <article key={plan.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
          <p className="font-medium">
            {plan.title} · {plan.firstName} {plan.lastName} · {talentStatusLabel(plan.status)}
          </p>
          <ul className="space-y-2 text-sm">
            {plan.items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {item.title} · {talentStatusLabel(item.status)}
                </span>
                {item.status !== "DONE" ? <DevelopmentItemDoneButton itemId={item.id} /> : null}
              </li>
            ))}
          </ul>
          <DevelopmentItemCreateForm
            planId={plan.id}
            skills={skills.map((skill) => ({ id: skill.id, label: skill.name }))}
            courses={courses.map((course) => ({ id: course.id, label: course.title }))}
          />
        </article>
      ))}
    </section>
  );
}

export default function CareerPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CareerContent />
    </Suspense>
  );
}
