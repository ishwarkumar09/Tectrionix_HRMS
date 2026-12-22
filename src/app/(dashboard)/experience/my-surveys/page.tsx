import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { listOpenSurveysForEmployee } from "@/db/queries/experience";
import { experienceStatusLabel } from "@/lib/experience-constants";
import { requirePageAccess } from "@/lib/page-access";

async function MySurveysContent() {
  const access = await requirePageAccess(["engagement.read_self", "engagement.respond"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view surveys." />
      </section>
    );
  }
  const employee = await getEmployeeByUserId(access.user.id);
  if (!employee) {
    return (
      <section className="space-y-6">
        <PageHeader title="My surveys" />
        <EmptyState title="No employee record" description="Link an employee profile to respond to surveys." />
      </section>
    );
  }
  const surveys = await listOpenSurveysForEmployee(employee.id);
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title="My surveys"
        description="Open pulse, engagement, and eNPS surveys. Anonymous surveys do not attach your name to answers."
      />
      <DataTable
        tableId="experience-my-surveys"
        rows={surveys}
        getRowKey={(row) => row.id}
        emptyTitle="No open surveys"
        emptyDescription="HR will publish surveys here when they open."
        columns={[
          {
            key: "title",
            header: "Survey",
            render: (row) => (
              <Link href={`/experience/surveys/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {row.title}
              </Link>
            ),
            searchValue: (row) => row.title,
          },
          { key: "kind", header: "Kind", render: (row) => experienceStatusLabel(row.kind) },
          {
            key: "status",
            header: "Your status",
            render: (row) => <Badge>{row.completed ? "Submitted" : "Open"}</Badge>,
          },
        ]}
      />
    </section>
  );
}

export default function MySurveysPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MySurveysContent />
    </Suspense>
  );
}
