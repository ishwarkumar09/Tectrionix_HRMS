import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ProbationDecisionForm, ProbationReviewForm } from "@/components/hiring/hiring-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { listProbationEmployees, listProbationReviews } from "@/db/queries/hiring";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { formatDate } from "@/lib/format";
import { hiringStatusLabel } from "@/lib/hiring-constants";
import { getOrganizationDateFormat } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";
import { organizationEffectiveDate } from "@/services/employees/history";

async function ProbationContent() {
  const access = await requirePageAccess(["lifecycle.manage", "lifecycle.approve"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Probation tracking is limited to managers and HR." />
      </section>
    );
  }

  const viewer = await getEmployeeByUserId(access.user.id);
  const links = await listManagerLinks();
  const visible = visibleEmployeeIds(access.user, viewer?.id ?? null, links);
  const canManage = hasPermission(access.user, "lifecycle.manage");
  const [employees, reviews, dateFormat, today] = await Promise.all([
    listProbationEmployees(),
    listProbationReviews(),
    getOrganizationDateFormat(),
    organizationEffectiveDate(),
  ]);
  const scopedEmployees = employees.filter((row) => {
    if (!row.probationEndDate) return false;
    if (!visible) return true;
    return visible.has(row.id);
  });
  const scopedReviews = reviews.filter((row) => !visible || visible.has(row.employeeId));

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="People"
        title="Probation"
        description="Review unconfirmed employees and record confirmation, extension, or termination recommendations."
      />
      <ProbationReviewForm
        today={today}
        employees={scopedEmployees.map((row) => ({
          id: row.id,
          label: `${row.employeeCode} · ${row.firstName} ${row.lastName}`,
        }))}
      />
      <DataTable
        tableId="probation-employees"
        rows={scopedEmployees}
        getRowKey={(row) => row.id}
        emptyTitle="No employees on probation"
        emptyDescription="Employees without a confirmation date appear here."
        columns={[
          {
            key: "employee",
            header: "Employee",
            render: (row) => `${row.employeeCode} · ${row.firstName} ${row.lastName}`,
            searchValue: (row) => `${row.employeeCode} ${row.firstName} ${row.lastName}`,
          },
          {
            key: "joined",
            header: "Joined",
            render: (row) => formatDate(row.joiningDate, dateFormat),
          },
          {
            key: "probation",
            header: "Probation ends",
            render: (row) => (row.probationEndDate ? formatDate(row.probationEndDate, dateFormat) : "—"),
          },
        ]}
      />
      <div className="space-y-3">
        <h2 className="text-base font-semibold">Reviews</h2>
        {scopedReviews.length === 0 ? (
          <EmptyState title="No reviews" description="Submitted probation reviews appear here." />
        ) : (
          scopedReviews.map((review) => (
            <article key={review.id} className="space-y-2 rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium">
                  {review.employeeCode} · {review.firstName} {review.lastName}
                </p>
                <Badge>{hiringStatusLabel(review.recommendation)}</Badge>
                <Badge>{hiringStatusLabel(review.status)}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Reviewed {formatDate(review.reviewDate, dateFormat)}
                {review.extendTo ? ` · extend to ${formatDate(review.extendTo, dateFormat)}` : ""}
              </p>
              {review.notes ? <p className="text-sm">{review.notes}</p> : null}
              {canManage && review.status === "SUBMITTED" ? (
                <ProbationDecisionForm reviewId={review.id} />
              ) : null}
            </article>
          ))
        )}
      </div>
    </section>
  );
}

export default function ProbationPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProbationContent />
    </Suspense>
  );
}
