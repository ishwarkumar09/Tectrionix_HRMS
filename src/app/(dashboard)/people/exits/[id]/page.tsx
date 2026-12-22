import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  ClearanceItemForm,
  CompleteExitButton,
  ExitInterviewForm,
  ExitReviewForm,
} from "@/components/hiring/hiring-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId, getEmployeeRecord, listManagerLinks } from "@/db/queries/employees";
import { getExitInterview, getExitRequest, listClearanceItems } from "@/db/queries/hiring";
import { canViewEmployee } from "@/lib/employee-access";
import { formatDate } from "@/lib/format";
import { hiringStatusLabel } from "@/lib/hiring-constants";
import { getOrganizationDateFormat } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";
import { organizationEffectiveDate } from "@/services/employees/history";

async function ExitDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess([
    "lifecycle.manage",
    "lifecycle.approve",
    "lifecycle.read_self",
  ]);
  const { id } = await params;
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view this exit request." />
      </section>
    );
  }

  const request = await getExitRequest(id);
  if (!request) {
    return (
      <section className="space-y-6">
        <PageHeader title="Exit not found" />
        <EmptyState title="Missing record" description="This exit request is no longer available." />
      </section>
    );
  }

  const viewer = await getEmployeeByUserId(access.user.id);
  const links = await listManagerLinks();
  const canView =
    viewer?.id === request.employeeId ||
    canViewEmployee(access.user, request.employeeId, viewer?.id ?? null, links) ||
    hasPermission(access.user, "lifecycle.manage");
  if (!canView) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot view this exit request." />
      </section>
    );
  }

  const [employee, items, interview, dateFormat, today] = await Promise.all([
    getEmployeeRecord(request.employeeId),
    listClearanceItems(request.id),
    getExitInterview(request.id),
    getOrganizationDateFormat(),
    organizationEffectiveDate(),
  ]);
  const canManage = hasPermission(access.user, "lifecycle.manage");

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Exit"
        title={employee ? `${employee.firstName} ${employee.lastName}` : "Exit request"}
        description={`${hiringStatusLabel(request.kind)} · last day ${formatDate(request.lastWorkingDay, dateFormat)}`}
      />
      <div className="rounded-2xl border border-border bg-card p-4 text-sm">
        <Badge>{hiringStatusLabel(request.status)}</Badge>
        <p className="mt-2">{request.reason}</p>
        {request.managerNote ? <p className="mt-2 text-muted-foreground">Manager: {request.managerNote}</p> : null}
        {request.hrNote ? <p className="mt-2 text-muted-foreground">HR: {request.hrNote}</p> : null}
      </div>
      {["PENDING_MANAGER", "PENDING_HR"].includes(request.status) ? (
        <ExitReviewForm exitRequestId={request.id} />
      ) : null}
      {items.length > 0 ? (
        <div className="space-y-3">
          <h2 className="text-base font-semibold">Clearance</h2>
          {items.map((item) => (
            <article key={item.id} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">{item.title}</p>
                <p className="text-sm text-muted-foreground">{hiringStatusLabel(item.ownerRole)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge>{hiringStatusLabel(item.status)}</Badge>
                {canManage && request.status === "CLEARANCE" ? (
                  <ClearanceItemForm key={`${item.id}-${item.status}`} itemId={item.id} status={item.status} />
                ) : null}
              </div>
            </article>
          ))}
        </div>
      ) : null}
      {canManage && request.status === "CLEARANCE" ? (
        <ExitInterviewForm exitRequestId={request.id} today={today} interview={interview} />
      ) : interview ? (
        <div className="rounded-2xl border border-border bg-card p-4 text-sm">
          <p className="font-medium">Exit interview</p>
          <p className="mt-2 text-muted-foreground">
            Conducted {formatDate(interview.conductedOn, dateFormat)}
          </p>
          {interview.feedback ? <p className="mt-2">{interview.feedback}</p> : null}
        </div>
      ) : null}
      {canManage && request.status === "CLEARANCE" ? (
        <CompleteExitButton exitRequestId={request.id} />
      ) : null}
    </section>
  );
}

export default function ExitDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ExitDetailContent params={params} />
    </Suspense>
  );
}
