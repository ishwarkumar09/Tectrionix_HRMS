import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { GoalReviewActions, ObjectiveCreateForm } from "@/components/talent/talent-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listActiveDepartments } from "@/db/queries/departments";
import { getEmployeeByUserId, listEmployeeOptions, listManagerLinks } from "@/db/queries/employees";
import { listObjectives } from "@/db/queries/talent";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { hasPermission } from "@/lib/permission-check";
import { talentStatusLabel } from "@/lib/talent-constants";
import { requirePageAccess } from "@/lib/page-access";

async function GoalsContent() {
  const access = await requirePageAccess(["goals.manage", "performance.review", "goals.read_self"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view organization goals." />
      </section>
    );
  }
  const manage = hasPermission(access.user, "goals.manage");
  const review = hasPermission(access.user, "performance.review");
  const viewer = await getEmployeeByUserId(access.user.id);
  const links = manage ? [] : await listManagerLinks();
  const visible = manage ? null : visibleEmployeeIds(access.user, viewer?.id ?? null, links);
  const [owned, cascade, employees, departments] = await Promise.all([
    listObjectives(manage ? undefined : { ownerIds: visible ? [...visible] : viewer ? [viewer.id] : [] }),
    manage ? Promise.resolve([]) : listObjectives({ level: "COMPANY" }),
    listEmployeeOptions(),
    listActiveDepartments(),
  ]);
  const departmentCascade = manage
    ? []
    : (await listObjectives({ level: "DEPARTMENT" })).filter(
        (row) => row.departmentId && viewer?.departmentId === row.departmentId,
      );
  const seen = new Set(owned.map((row) => row.id));
  const objectives = [
    ...owned,
    ...cascade.filter((row) => !seen.has(row.id) && row.visibility !== "PRIVATE"),
    ...departmentCascade.filter((row) => !seen.has(row.id)),
  ];
  const pending = objectives.filter((row) => row.status === "PENDING_APPROVAL");
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Performance and Development"
        title="Goals"
        description="Company, department, team, and individual objectives with key results and check-ins."
        actions={
          manage ? (
            <ObjectiveCreateForm
              employees={employees.map((employee) => ({
                id: employee.id,
                label: employeeDisplayName(employee),
              }))}
              departments={departments.map((department) => ({
                id: department.id,
                label: department.name,
              }))}
              parents={objectives.map((row) => ({ id: row.id, label: row.title }))}
              allowOrgLevels
            />
          ) : null
        }
      />
      {review && pending.length > 0 ? (
        <div className="space-y-3">
          {pending.map((row) => (
            <article key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
              <div>
                <p className="font-medium">{row.title}</p>
                <p className="text-sm text-muted-foreground">
                  {row.firstName ? `${row.firstName} ${row.lastName}` : "Unassigned"}
                </p>
              </div>
              <GoalReviewActions objectiveId={row.id} />
            </article>
          ))}
        </div>
      ) : null}
      <DataTable
        tableId="talent-goals"
        rows={objectives}
        getRowKey={(row) => row.id}
        emptyTitle="No goals"
        emptyDescription="Create a company or department objective to start the cascade."
        columns={[
          {
            key: "title",
            header: "Goal",
            render: (row) => (
              <Link href={`/talent/goals/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {row.title}
              </Link>
            ),
            searchValue: (row) => row.title,
          },
          { key: "level", header: "Level", render: (row) => talentStatusLabel(row.level) },
          {
            key: "owner",
            header: "Owner",
            render: (row) => (row.firstName ? `${row.firstName} ${row.lastName}` : "—"),
          },
          { key: "progress", header: "Progress", render: (row) => `${row.progress}%` },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{talentStatusLabel(row.status)}</Badge>,
          },
        ]}
      />
    </section>
  );
}

export default function GoalsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <GoalsContent />
    </Suspense>
  );
}
