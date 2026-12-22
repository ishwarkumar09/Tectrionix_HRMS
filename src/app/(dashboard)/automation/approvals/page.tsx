import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ApprovalDecisionForm } from "@/components/automation/automation-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getApprovalRequest, listApprovalRequests } from "@/db/queries/automation";
import { getEmployeeByUserId } from "@/db/queries/employees";
import { automationStatusLabel } from "@/lib/automation-constants";
import { formatDateTime } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function ApprovalsContent() {
  const access = await requirePageAccess(["approvals.read_self", "approvals.act"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view workflow approvals." />
      </section>
    );
  }
  const employee = await getEmployeeByUserId(access.user.id);
  const manage = hasPermission(access.user, "workflows.manage");
  const [rows, timezone, dateFormat] = await Promise.all([
    listApprovalRequests({ employeeId: employee?.id, userId: access.user.id, manage }),
    getOrganizationTimezone(),
    getOrganizationDateFormat(),
  ]);
  const details = await Promise.all(rows.map((row) => getApprovalRequest(row.id)));
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Automation"
        title="Approvals"
        description="Generic multi-level approvals created by workflows. Leave and attendance approvals stay on their own pages."
      />
      {rows.length === 0 ? (
        <EmptyState title="No workflow approvals" description="Approvals appear here when a workflow assigns an approver." />
      ) : (
        <div className="space-y-4">
          {details.map((request) =>
            request ? (
              <article key={request.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{request.title}</h2>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(request.createdAt, timezone, dateFormat)} · Level {request.currentLevel}
                    </p>
                  </div>
                  <Badge>{automationStatusLabel(request.status)}</Badge>
                </div>
                <ul className="text-sm text-muted-foreground">
                  {request.steps.map((step) => (
                    <li key={step.id}>
                      Level {step.level}: {automationStatusLabel(step.status)}
                    </li>
                  ))}
                </ul>
                {request.status === "PENDING" && hasPermission(access.user, "approvals.act") ? (
                  <ApprovalDecisionForm requestId={request.id} />
                ) : null}
              </article>
            ) : null,
          )}
        </div>
      )}
    </section>
  );
}

export default function ApprovalsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ApprovalsContent />
    </Suspense>
  );
}
