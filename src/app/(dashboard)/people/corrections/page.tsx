import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { CorrectionReviewActions } from "@/components/employees/correction-review";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listPendingProfileCorrections } from "@/db/queries/employee-profile";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { requirePageAccess } from "@/lib/page-access";
import { formatDateTime } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { profileCorrectionFieldLabel } from "@/lib/status-labels";

async function CorrectionsContent() {
  const access = await requirePageAccess(["employees.manage"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="Only HR and administrators can review profile corrections."
        />
      </section>
    );
  }

  const rows = await listPendingProfileCorrections();
  const timezone = await getOrganizationTimezone();
  const dateFormat = await getOrganizationDateFormat();

  return (
    <section className="space-y-6">
      <PageHeader
        title="Profile corrections"
        description="Review employee requests to correct personal or identity fields."
      />
      {rows.length === 0 ? (
        <EmptyState
          title="No pending corrections"
          description="Employee correction requests will appear here."
        />
      ) : (
        <ul className="space-y-4">
          {rows.map((row) => (
            <li key={row.id} className="rounded-2xl border border-border bg-card p-5">
              <p className="font-medium">
                {employeeDisplayName(row)} · {row.employeeCode}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {profileCorrectionFieldLabel(row.fieldName)}: {row.currentValue ?? "Empty"} → {row.requestedValue}
              </p>
              <p className="mt-1 text-sm">{row.reason}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {formatDateTime(row.createdAt, timezone, dateFormat)}
              </p>
              <div className="mt-4">
                <CorrectionReviewActions requestId={row.id} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function CorrectionsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CorrectionsContent />
    </Suspense>
  );
}
