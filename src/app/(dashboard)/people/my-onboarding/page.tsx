import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { OnboardingTaskButtons } from "@/components/hiring/hiring-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { getOnboardingCaseByEmployee, listOnboardingTasks } from "@/db/queries/hiring";
import { formatDate } from "@/lib/format";
import { hiringStatusLabel } from "@/lib/hiring-constants";
import { getOrganizationDateFormat } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";

async function MyOnboardingContent() {
  const access = await requirePageAccess(["onboarding.read_self"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Onboarding is available to employees." />
      </section>
    );
  }

  const employee = await getEmployeeByUserId(access.user.id);
  if (!employee) {
    return (
      <section className="space-y-6">
        <PageHeader title="My onboarding" />
        <EmptyState title="No employee profile" description="This account is not linked to an employee." />
      </section>
    );
  }

  const onboardingCase = await getOnboardingCaseByEmployee(employee.id);
  if (!onboardingCase) {
    return (
      <section className="space-y-6">
        <PageHeader title="My onboarding" description="Your joining checklist appears here after hire." />
        <EmptyState title="No onboarding case" description="There is no active onboarding checklist for you." />
      </section>
    );
  }

  const [tasks, dateFormat] = await Promise.all([
    listOnboardingTasks(onboardingCase.id),
    getOrganizationDateFormat(),
  ]);

  return (
    <section className="space-y-6">
      <PageHeader
        title="My onboarding"
        description={`Started ${formatDate(onboardingCase.startedOn, dateFormat)}`}
      />
      <Badge>{hiringStatusLabel(onboardingCase.status)}</Badge>
      <div className="space-y-3">
        {tasks.map((task) => {
          const canUpdate =
            task.ownerEmployeeId === employee.id || task.ownerRole === "EMPLOYEE";
          return (
            <article key={task.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">{task.title}</p>
                <p className="text-sm text-muted-foreground">
                  {hiringStatusLabel(task.ownerRole)}
                  {task.dueDate ? ` · due ${formatDate(task.dueDate, dateFormat)}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge>{hiringStatusLabel(task.status)}</Badge>
                {canUpdate ? <OnboardingTaskButtons taskId={task.id} status={task.status} /> : null}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default function MyOnboardingPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyOnboardingContent />
    </Suspense>
  );
}
