import { Suspense } from "react";
import { LeaveRequestActions } from "@/components/leave/leave-request-actions";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { listLeaveRequests } from "@/db/queries/leave";
import { canReviewLeaveRequest, visibleLeaveEmployeeIds } from "@/lib/leave-access";
import { leaveStatusLabel } from "@/lib/leave-constants";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { requirePageAccess } from "@/lib/page-access";

async function TeamLeaveContent() {
  const access = await requirePageAccess([
    "leave.approve",
    "leave.read_team",
    "leave.read_all",
  ]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You can only review leave requests you are allowed to see."
        />
      </section>
    );
  }

  const viewer = await getEmployeeByUserId(access.user.id);
  const links = await listManagerLinks();
  const visibleIds = visibleLeaveEmployeeIds(
    access.user,
    viewer?.id ?? null,
    links,
  );
  const requests = await listLeaveRequests({ visibleIds });

  return (
    <section className="space-y-6">
      <PageHeader
        title="Team Approvals"
        description="Review leave requests for people you are allowed to approve."
      />
      {requests.length === 0 ? (
        <EmptyState
          title="No leave requests"
          description="Team leave requests will appear here."
        />
      ) : (
        <ul className="space-y-3">
          {requests.map((request) => (
            <li key={request.id} className="space-y-2 rounded-2xl border border-border bg-card p-5 text-sm">
              <p className="font-medium">
                {employeeDisplayName(request)} · {request.employeeCode}
              </p>
              <p className="text-muted-foreground">
                {request.leaveTypeName} · {request.startDate} to {request.endDate} ·{" "}
                {leaveStatusLabel(request.status)} · {Number(request.duration)} day(s)
              </p>
              <p>{request.reason}</p>
              {request.reviewComment ? (
                <p className="text-muted-foreground">Review: {request.reviewComment}</p>
              ) : null}
              <LeaveRequestActions
                requestId={request.id}
                canReview={
                  request.status === "PENDING" &&
                  canReviewLeaveRequest(
                    access.user,
                    request.employeeId,
                    request.userId,
                    viewer?.id ?? null,
                    links,
                  )
                }
                canCancel={false}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function TeamLeavePage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading leave approvals...</p>}>
      <TeamLeaveContent />
    </Suspense>
  );
}
