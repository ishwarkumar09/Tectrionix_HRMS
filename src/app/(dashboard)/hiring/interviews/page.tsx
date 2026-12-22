import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { InterviewFeedbackForm, InterviewScheduleForm } from "@/components/hiring/hiring-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId, listEmployeeOptions } from "@/db/queries/employees";
import { listApplications, listInterviews } from "@/db/queries/hiring";
import { formatDateTime } from "@/lib/format";
import { hiringStatusLabel } from "@/lib/hiring-constants";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { getOrganizationDateFormat, getOrganizationTimezone } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function InterviewsContent() {
  const access = await requirePageAccess(["hiring.read", "hiring.manage", "hiring.interview"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Interview records are limited to authorized roles." />
      </section>
    );
  }

  const viewer = await getEmployeeByUserId(access.user.id);
  const canManage = hasPermission(access.user, "hiring.manage");
  const canSeeAll = canManage || hasPermission(access.user, "hiring.read");
  const [rows, applications, employees, dateFormat, timezone] = await Promise.all([
    listInterviews(canSeeAll ? undefined : { interviewerEmployeeId: viewer?.id }),
    listApplications(),
    listEmployeeOptions(),
    getOrganizationDateFormat(),
    getOrganizationTimezone(),
  ]);
  const schedulable = applications.filter((row) =>
    ["APPLIED", "SCREENING", "INTERVIEW"].includes(row.stage),
  );

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Hiring"
        title="Interviews"
        description="Schedule interviews and record structured feedback."
        actions={
          canManage ? (
            <InterviewScheduleForm
              applications={schedulable.map((row) => ({
                id: row.id,
                label: `${row.firstName} ${row.lastName} · ${row.postingTitle}`,
              }))}
              interviewers={employees.map((row) => ({
                id: row.id,
                label: `${row.employeeCode} · ${employeeDisplayName(row)}`,
              }))}
            />
          ) : null
        }
      />
      {rows.length === 0 ? (
        <EmptyState title="No interviews" description="Scheduled interviews will appear here." />
      ) : (
        <div className="space-y-4">
          {rows.map((row) => (
            <article key={row.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-medium">
                  {row.firstName} {row.lastName}
                </h2>
                <Badge>{hiringStatusLabel(row.status)}</Badge>
                <span className="text-sm text-muted-foreground">{row.postingTitle}</span>
              </div>
              <p className="text-sm text-muted-foreground">
                {row.interviewerFirstName} {row.interviewerLastName} · {hiringStatusLabel(row.mode)} ·{" "}
                {formatDateTime(row.scheduledAt, timezone, dateFormat)}
              </p>
              {row.recommendation ? (
                <p className="text-sm">
                  Feedback: {hiringStatusLabel(row.recommendation)} · {row.rating}/5
                  {row.comments ? ` · ${row.comments}` : ""}
                </p>
              ) : row.status === "SCHEDULED" ? (
                <InterviewFeedbackForm interviewId={row.id} />
              ) : null}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default function InterviewsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <InterviewsContent />
    </Suspense>
  );
}
