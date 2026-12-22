import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  GoalCheckinForm,
  GoalCommentForm,
  GoalCompleteButton,
  GoalReviewActions,
  KeyResultCreateForm,
  KeyResultProgressForm,
} from "@/components/talent/talent-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import {
  getObjective,
  listGoalCheckins,
  listGoalComments,
  listKeyResults,
} from "@/db/queries/talent";
import { formatDateTime } from "@/lib/format";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { canAccessObjective } from "@/lib/talent-access";
import { talentStatusLabel } from "@/lib/talent-constants";
import { requirePageAccess } from "@/lib/page-access";

async function GoalDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["goals.read_self", "goals.manage", "performance.review"]);
  const { id } = await params;
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot open this goal." />
      </section>
    );
  }
  const objective = await getObjective(id);
  if (!objective) {
    return (
      <section className="space-y-6">
        <PageHeader title="Goal not found" />
        <EmptyState title="No goal" description="This objective does not exist." />
      </section>
    );
  }
  if (!(await canAccessObjective(access.user, objective))) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot open this goal." />
      </section>
    );
  }
  const [keyResults, checkins, comments, dateFormat, timezone] = await Promise.all([
    listKeyResults(objective.id),
    listGoalCheckins(objective.id),
    listGoalComments(objective.id),
    getOrganizationDateFormat(),
    getOrganizationTimezone(),
  ]);
  const canReview =
    objective.status === "PENDING_APPROVAL" &&
    (hasPermission(access.user, "goals.manage") || hasPermission(access.user, "performance.review"));
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Performance and Development"
        title={objective.title}
        description={objective.description ?? "Track key results, check-ins, and comments."}
        actions={objective.status === "ACTIVE" ? <GoalCompleteButton objectiveId={objective.id} /> : null}
      />
      <div className="flex flex-wrap gap-2">
        <Badge>{talentStatusLabel(objective.level)}</Badge>
        <Badge>{talentStatusLabel(objective.status)}</Badge>
        <Badge>{`${objective.progress}%`}</Badge>
        <Badge>{`Confidence ${objective.confidence}`}</Badge>
      </div>
      {canReview ? <GoalReviewActions objectiveId={objective.id} /> : null}
      <KeyResultCreateForm objectiveId={objective.id} />
      <div className="space-y-3">
        {keyResults.length === 0 ? (
          <EmptyState title="No key results" description="Add measurable key results for this objective." />
        ) : (
          keyResults.map((row) => (
            <article key={row.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap justify-between gap-2">
                <p className="font-medium">{row.title}</p>
                <p className="text-sm text-muted-foreground">
                  {row.currentValue} / {row.targetValue} {row.unit} · {row.progress}%
                </p>
              </div>
              <KeyResultProgressForm keyResultId={row.id} />
            </article>
          ))
        )}
      </div>
      <GoalCheckinForm objectiveId={objective.id} />
      <ul className="space-y-2 text-sm">
        {checkins.map((row) => (
          <li key={row.id} className="rounded-xl border border-border bg-card p-3">
            {row.firstName} {row.lastName} · {row.progress}% · confidence {row.confidence}
            {row.comment ? ` · ${row.comment}` : ""} · {formatDateTime(row.createdAt, timezone, dateFormat)}
          </li>
        ))}
      </ul>
      <GoalCommentForm objectiveId={objective.id} />
      <ul className="space-y-2 text-sm">
        {comments.map((row) => (
          <li key={row.id} className="rounded-xl border border-border bg-card p-3">
            {row.firstName} {row.lastName}: {row.body}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function GoalDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <GoalDetailContent params={params} />
    </Suspense>
  );
}
