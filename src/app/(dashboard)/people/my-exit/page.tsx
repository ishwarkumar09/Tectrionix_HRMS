import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { CancelExitButton, ExitRequestForm } from "@/components/hiring/hiring-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { listExitRequests } from "@/db/queries/hiring";
import { formatDate } from "@/lib/format";
import { hiringStatusLabel } from "@/lib/hiring-constants";
import { getOrganizationDateFormat } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";

async function MyExitContent() {
  const access = await requirePageAccess(["lifecycle.read_self"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Exit self-service is available to employees." />
      </section>
    );
  }

  const employee = await getEmployeeByUserId(access.user.id);
  if (!employee) {
    return (
      <section className="space-y-6">
        <PageHeader title="My exit" />
        <EmptyState title="No employee profile" description="This account is not linked to an employee." />
      </section>
    );
  }

  const [rows, dateFormat] = await Promise.all([
    listExitRequests({ employeeId: employee.id }),
    getOrganizationDateFormat(),
  ]);
  const open = rows.find((row) =>
    ["PENDING_MANAGER", "PENDING_HR", "CLEARANCE"].includes(row.status),
  );

  return (
    <section className="space-y-6">
      <PageHeader
        title="My exit"
        description="Submit a resignation and follow clearance until the last working day."
      />
      {!open && ["ACTIVE", "ON_LEAVE"].includes(employee.employmentStatus) ? (
        <ExitRequestForm kind="RESIGNATION" />
      ) : null}
      {rows.length === 0 ? (
        <EmptyState title="No exit requests" description="You have not submitted a resignation." />
      ) : (
        <div className="space-y-3">
          {rows.map((row) => (
            <article key={row.id} className="space-y-2 rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/people/exits/${row.id}`} className="font-medium underline-offset-4 hover:underline">
                  {hiringStatusLabel(row.kind)}
                </Link>
                <Badge>{hiringStatusLabel(row.status)}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Last working day {formatDate(row.lastWorkingDay, dateFormat)}
              </p>
              <p className="text-sm">{row.reason}</p>
              {["PENDING_MANAGER", "PENDING_HR"].includes(row.status) ? (
                <CancelExitButton exitRequestId={row.id} />
              ) : null}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default function MyExitPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyExitContent />
    </Suspense>
  );
}
