import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ObjectiveCreateForm } from "@/components/talent/talent-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { listObjectives } from "@/db/queries/talent";
import { talentStatusLabel } from "@/lib/talent-constants";
import { requirePageAccess } from "@/lib/page-access";

async function MyGoalsContent() {
  const access = await requirePageAccess(["goals.read_self"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view goals." />
      </section>
    );
  }
  const employee = await getEmployeeByUserId(access.user.id);
  const [mine, company] = await Promise.all([
    employee ? listObjectives({ ownerEmployeeId: employee.id }) : Promise.resolve([]),
    listObjectives({ level: "COMPANY" }),
  ]);
  const cascade = company.filter(
    (row) =>
      row.visibility === "ORGANIZATION" ||
      (row.visibility === "DEPARTMENT" && employee?.departmentId === row.departmentId),
  );
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Performance and Development"
        title="My goals"
        description="Individual objectives cascade from company and department goals. Completion is one input to reviews, not the only measure."
        actions={
          employee ? (
            <ObjectiveCreateForm
              employees={[]}
              departments={[]}
              parents={cascade.map((row) => ({ id: row.id, label: row.title }))}
              allowOrgLevels={false}
              defaultOwnerId={employee.id}
            />
          ) : null
        }
      />
      <DataTable
        tableId="talent-my-goals"
        rows={mine}
        getRowKey={(row) => row.id}
        emptyTitle="No goals"
        emptyDescription="Create an individual goal for manager approval."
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
          {
            key: "period",
            header: "Period",
            render: (row) =>
              `${talentStatusLabel(row.periodKind)} ${row.year}${row.quarter ? ` Q${row.quarter}` : ""}`,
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

export default function MyGoalsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyGoalsContent />
    </Suspense>
  );
}
