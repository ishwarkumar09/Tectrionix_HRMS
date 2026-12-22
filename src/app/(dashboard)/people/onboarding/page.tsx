import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listOnboardingCases } from "@/db/queries/hiring";
import { formatDate } from "@/lib/format";
import { hiringStatusLabel } from "@/lib/hiring-constants";
import { getOrganizationDateFormat } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";

async function OnboardingContent() {
  const access = await requirePageAccess(["onboarding.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Onboarding administration is limited to HR." />
      </section>
    );
  }

  const [rows, dateFormat] = await Promise.all([
    listOnboardingCases(),
    getOrganizationDateFormat(),
  ]);

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="People"
        title="Onboarding"
        description="Checklist cases created when a candidate is hired."
      />
      <DataTable
        tableId="onboarding-cases"
        rows={rows}
        getRowKey={(row) => row.id}
        emptyTitle="No onboarding cases"
        emptyDescription="Hiring a candidate starts an onboarding checklist automatically."
        columns={[
          {
            key: "employee",
            header: "Employee",
            render: (row) => (
              <Link href={`/people/onboarding/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {row.employeeCode} · {row.firstName} {row.lastName}
              </Link>
            ),
            searchValue: (row) => `${row.employeeCode} ${row.firstName} ${row.lastName}`,
          },
          {
            key: "started",
            header: "Started",
            render: (row) => formatDate(row.startedOn, dateFormat),
          },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{hiringStatusLabel(row.status)}</Badge>,
          },
        ]}
      />
    </section>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OnboardingContent />
    </Suspense>
  );
}
