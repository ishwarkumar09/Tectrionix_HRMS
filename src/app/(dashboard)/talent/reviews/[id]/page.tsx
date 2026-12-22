import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ReviewStageForm, ReviewerAssignForm } from "@/components/talent/talent-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId, listEmployeeOptions } from "@/db/queries/employees";
import {
  getPerformanceReview,
  listReviewResponses,
  listReviewReviewers,
  listTemplateQuestions,
} from "@/db/queries/talent";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { hasPermission } from "@/lib/permission-check";
import { talentStatusLabel } from "@/lib/talent-constants";
import { requirePageAccess } from "@/lib/page-access";

async function ReviewDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess([
    "performance.read_self",
    "performance.review",
    "performance.manage",
  ]);
  const { id } = await params;
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot open this review." />
      </section>
    );
  }
  const review = await getPerformanceReview(id);
  if (!review) {
    return (
      <section className="space-y-6">
        <PageHeader title="Review not found" />
        <EmptyState title="No review" description="This performance review does not exist." />
      </section>
    );
  }
  const viewer = await getEmployeeByUserId(access.user.id);
  const reviewers = await listReviewReviewers(review.id);
  const manage = hasPermission(access.user, "performance.manage");
  const isSelf = viewer?.id === review.employeeId;
  const isManager = viewer?.id === review.managerId;
  const isAssigned = reviewers.some((row) => row.reviewerEmployeeId === viewer?.id);
  if (!manage && !isSelf && !isManager && !isAssigned) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You can open only reviews you take part in." />
      </section>
    );
  }
  const [questions, responses, employees] = await Promise.all([
    listTemplateQuestions(review.templateId),
    listReviewResponses(review.id),
    listEmployeeOptions(),
  ]);
  const canAct =
    review.status !== "FINALIZED" &&
    ((review.status === "SELF_REVIEW" && isSelf) ||
      (review.status === "MANAGER_REVIEW" && (isManager || manage)) ||
      (review.status === "ADDITIONAL_REVIEW" && isAssigned) ||
      (review.status === "HR_REVIEW" && manage));
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow={review.cycleName}
        title={employeeDisplayName(review)}
        description="Self, manager, additional, and HR stages stay separate from attendance and tracked hours."
      />
      <div className="flex flex-wrap gap-2">
        <Badge>{talentStatusLabel(review.status)}</Badge>
        {review.overallRating ? <Badge tone="strong">{`Rating ${review.overallRating}`}</Badge> : null}
      </div>
      {review.strengths || review.managerFeedback || review.employeeComments ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <article className="rounded-2xl border border-border bg-card p-4 text-sm">
            <p className="font-medium">Strengths</p>
            <p className="mt-2 text-muted-foreground">{review.strengths ?? "—"}</p>
          </article>
          <article className="rounded-2xl border border-border bg-card p-4 text-sm">
            <p className="font-medium">Manager feedback</p>
            <p className="mt-2 text-muted-foreground">{review.managerFeedback ?? "—"}</p>
          </article>
        </div>
      ) : null}
      {reviewers.length > 0 ? (
        <ul className="space-y-2 text-sm">
          {reviewers.map((row) => (
            <li key={row.id} className="rounded-xl border border-border bg-card p-3">
              {row.firstName} {row.lastName} · {talentStatusLabel(row.kind)} · {talentStatusLabel(row.status)}
            </li>
          ))}
        </ul>
      ) : null}
      {responses.length > 0 ? (
        <ul className="space-y-2 text-sm">
          {responses.map((response) => (
            <li key={response.id} className="rounded-xl border border-border bg-card p-3">
              {talentStatusLabel(response.reviewerRole)}
              {response.rating ? ` · ${response.rating}` : ""}
              {response.comment ? ` · ${response.comment}` : ""}
            </li>
          ))}
        </ul>
      ) : null}
      {(manage || isManager) && review.status !== "FINALIZED" ? (
        <ReviewerAssignForm
          reviewId={review.id}
          employees={employees.map((employee) => ({
            id: employee.id,
            label: employeeDisplayName(employee),
          }))}
        />
      ) : null}
      {canAct ? (
        <ReviewStageForm
          reviewId={review.id}
          status={review.status}
          questions={questions}
          canFinalize={manage}
        />
      ) : null}
    </section>
  );
}

export default function ReviewDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReviewDetailContent params={params} />
    </Suspense>
  );
}
