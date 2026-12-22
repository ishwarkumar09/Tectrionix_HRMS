import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { OnboardingTaskButtons } from "@/components/hiring/hiring-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeRecord } from "@/db/queries/employees";
import { getOnboardingCase, listOnboardingTasks } from "@/db/queries/hiring";
import { formatDate } from "@/lib/format";
import { hiringStatusLabel } from "@/lib/hiring-constants";
import { getOrganizationDateFormat } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";

async function OnboardingDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["onboarding.manage"]);
  const { id } = await params;
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Onboarding administration is limited to HR." />
      </section>
    );
  }

  const onboardingCase = await getOnboardingCase(id);
  if (!onboardingCase) {
    return (
      <section className="space-y-6">
        <PageHeader title="Onboarding not found" />
        <EmptyState title="Missing record" description="This onboarding case is no longer available." />
      </section>
    );
  }

  const [employee, tasks, dateFormat] = await Promise.all([
    getEmployeeRecord(onboardingCase.employeeId),
    listOnboardingTasks(onboardingCase.id),
    getOrganizationDateFormat(),
  ]);

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Onboarding"
        title={employee ? `${employee.firstName} ${employee.lastName}` : "Onboarding case"}
        description={`Started ${formatDate(onboardingCase.startedOn, dateFormat)}`}
        actions={
          employee ? (
            <Link href={`/people/employees/${employee.id}`} className="text-sm underline-offset-4 hover:underline">
              Employee record
            </Link>
          ) : null
        }
      />
      <Badge>{hiringStatusLabel(onboardingCase.status)}</Badge>
      <div className="space-y-3">
        {tasks.map((task) => (
          <article key={task.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">{task.title}</p>
              <p className="text-sm text-muted-foreground">
                {hiringStatusLabel(task.ownerRole)}
                {task.ownerFirstName ? ` · ${task.ownerFirstName} ${task.ownerLastName}` : ""}
                {task.dueDate ? ` · due ${formatDate(task.dueDate, dateFormat)}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge>{hiringStatusLabel(task.status)}</Badge>
              <OnboardingTaskButtons taskId={task.id} status={task.status} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default function OnboardingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OnboardingDetailContent params={params} />
    </Suspense>
  );
}
