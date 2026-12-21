import { Suspense } from "react";
import { CorrectionRequestForm } from "@/components/attendance/correction-form";
import { CorrectionReviewActions } from "@/components/attendance/correction-review-actions";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listCorrectionRequests } from "@/db/queries/attendance";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { correctionStatusLabel } from "@/lib/attendance-constants";
import {
  canCancelAttendanceCorrection,
  canReviewAttendanceCorrection,
} from "@/lib/attendance-corrections";
import { visibleAttendanceEmployeeIds } from "@/lib/attendance-scope";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { formatInOrganizationTimezone } from "@/lib/organization-format";
import { getOrganizationTimezone } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function CorrectionsContent() {
  const access = await requirePageAccess([
    "attendance.correct",
    "attendance.manage",
    "attendance.read_self",
  ]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view correction requests."
        />
      </section>
    );
  }

  const viewer = await getEmployeeByUserId(access.user.id);
  const links = await listManagerLinks();
  const visibleIds = visibleAttendanceEmployeeIds(
    access.user,
    viewer?.id ?? null,
    links,
  );
  const timezone = await getOrganizationTimezone();
  const requests = await listCorrectionRequests({
    visibleIds:
      hasPermission(access.user, "attendance.manage") ||
      hasPermission(access.user, "attendance.read_all")
        ? null
        : visibleIds,
    includeOwnEmployeeId: viewer?.id ?? null,
  });

  return (
    <section className="space-y-6">
      <PageHeader
        title="Correction Requests"
        description="Submit a correction for your own attendance, or review requests you are allowed to approve."
      />
      {viewer && hasPermission(access.user, "attendance.read_self") ? (
        <CorrectionRequestForm defaultDate={new Date().toISOString().slice(0, 10)} />
      ) : null}
      {requests.length === 0 ? (
        <EmptyState
          title="No correction requests yet"
          description="Submitted requests will appear here for review."
        />
      ) : (
        <ul className="space-y-3">
          {requests.map((request) => {
            const canReview =
              request.status === "PENDING" &&
              canReviewAttendanceCorrection(
                access.user,
                request.employeeId,
                request.userId,
                viewer?.id ?? null,
                links,
              );
            const canCancel = canCancelAttendanceCorrection(
              access.user,
              request.userId,
              request.status,
            );

            return (
              <li
                key={request.id}
                className="space-y-3 rounded-2xl border border-border bg-card p-5 text-sm"
              >
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <p className="font-medium">
                      {employeeDisplayName(request)} · {request.employeeCode}
                    </p>
                    <p className="text-muted-foreground">
                      {request.workDate} · {correctionStatusLabel(request.status)}
                    </p>
                  </div>
                  <p className="text-muted-foreground">
                    {request.requestedCheckInAt
                      ? `In ${formatInOrganizationTimezone(request.requestedCheckInAt, timezone, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}`
                      : "In unchanged"}
                    {" · "}
                    {request.requestedCheckOutAt
                      ? `Out ${formatInOrganizationTimezone(request.requestedCheckOutAt, timezone, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}`
                      : "Out unchanged"}
                  </p>
                </div>
                <p>{request.reason}</p>
                {request.reviewComment ? (
                  <p className="text-muted-foreground">Review: {request.reviewComment}</p>
                ) : null}
                <CorrectionReviewActions
                  requestId={request.id}
                  canReview={canReview}
                  canCancel={canCancel}
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function AttendanceCorrectionsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading corrections...</p>}>
      <CorrectionsContent />
    </Suspense>
  );
}
