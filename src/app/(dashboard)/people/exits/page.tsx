import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ExitRequestForm, ExitReviewForm } from "@/components/hiring/hiring-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId, listEmployeeOptions, listManagerLinks } from "@/db/queries/employees";
import { listExitRequests } from "@/db/queries/hiring";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { formatDate } from "@/lib/format";
import { hiringStatusLabel } from "@/lib/hiring-constants";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { getOrganizationDateFormat } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function ExitsContent() {
  const access = await requirePageAccess(["lifecycle.manage", "lifecycle.approve"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Exit administration is limited to managers and HR." />
      </section>
    );
  }

  const viewer = await getEmployeeByUserId(access.user.id);
  const links = await listManagerLinks();
  const visible = visibleEmployeeIds(access.user, viewer?.id ?? null, links);
  const canManage = hasPermission(access.user, "lifecycle.manage");
  const [rows, employees, dateFormat] = await Promise.all([
    listExitRequests(),
    listEmployeeOptions(),
    getOrganizationDateFormat(),
  ]);
  const scoped = rows.filter((row) => !visible || visible.has(row.employeeId));

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="People"
        title="Exits"
        description="Review resignations, start terminations, and complete clearance."
      />
      {canManage ? (
        <ExitRequestForm
          kind="TERMINATION"
          employees={employees
            .filter((row) => ["ACTIVE", "ON_LEAVE"].includes(row.employmentStatus))
            .map((row) => ({
              id: row.id,
              label: `${row.employeeCode} · ${employeeDisplayName(row)}`,
            }))}
        />
      ) : null}
      <DataTable
        tableId="exit-requests"
        rows={scoped}
        getRowKey={(row) => row.id}
        emptyTitle="No exit requests"
        emptyDescription="Resignations and terminations appear here."
        columns={[
          {
            key: "employee",
            header: "Employee",
            render: (row) => (
              <Link href={`/people/exits/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                {row.employeeCode} · {row.firstName} {row.lastName}
              </Link>
            ),
            searchValue: (row) => `${row.employeeCode} ${row.firstName} ${row.lastName}`,
          },
          { key: "kind", header: "Type", render: (row) => hiringStatusLabel(row.kind) },
          {
            key: "status",
            header: "Status",
            render: (row) => <Badge>{hiringStatusLabel(row.status)}</Badge>,
          },
          {
            key: "lwd",
            header: "Last day",
            render: (row) => formatDate(row.lastWorkingDay, dateFormat),
          },
          {
            key: "review",
            header: "Review",
            render: (row) =>
              ["PENDING_MANAGER", "PENDING_HR"].includes(row.status) ? (
                <ExitReviewForm exitRequestId={row.id} />
              ) : (
                "—"
              ),
          },
        ]}
      />
    </section>
  );
}

export default function ExitsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ExitsContent />
    </Suspense>
  );
}
