import { Suspense } from "react";
import Link from "next/link";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ApplyToPostingForm, PipelineStageForm } from "@/components/hiring/hiring-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import {
  getCandidate,
  listApplicationEvents,
  listApplications,
  listInterviews,
  listOpenPostings,
} from "@/db/queries/hiring";
import { formatDate } from "@/lib/format";
import { hiringStatusLabel } from "@/lib/hiring-constants";
import { getOrganizationDateFormat } from "@/lib/organization";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function CandidateDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["hiring.read", "hiring.manage"]);
  const { id } = await params;
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="Hiring records are limited to authorized roles." />
      </section>
    );
  }

  const candidate = await getCandidate(id);
  if (!candidate) {
    return (
      <section className="space-y-6">
        <PageHeader title="Candidate not found" />
        <EmptyState title="Missing record" description="This candidate is no longer available." />
      </section>
    );
  }

  const [applications, postings, interviews, dateFormat] = await Promise.all([
    listApplications({ candidateId: candidate.id }),
    listOpenPostings(),
    listInterviews(),
    getOrganizationDateFormat(),
  ]);
  const events = applications[0] ? await listApplicationEvents(applications[0].id) : [];
  const canManage = hasPermission(access.user, "hiring.manage");
  const candidateInterviews = interviews.filter((row) =>
    applications.some((application) => application.id === row.applicationId),
  );

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Hiring"
        title={`${candidate.firstName} ${candidate.lastName}`}
        description={candidate.email}
        actions={
          candidate.hiredEmployeeId ? (
            <Link href={`/people/employees/${candidate.hiredEmployeeId}`} className="text-sm underline-offset-4 hover:underline">
              Open employee record
            </Link>
          ) : null
        }
      />
      <div className="rounded-2xl border border-border bg-card p-4 text-sm">
        <p>Phone: {candidate.phone ?? "—"}</p>
        <p>Source: {candidate.source ?? "—"}</p>
        {candidate.resumeFileName ? (
          <p>
            Resume:{" "}
            <a href={`/api/hiring-files/resume/${candidate.id}`} className="underline-offset-4 hover:underline">
              {candidate.resumeFileName}
            </a>
          </p>
        ) : null}
      </div>
      {canManage && !candidate.hiredEmployeeId ? (
        <ApplyToPostingForm
          candidateId={candidate.id}
          postings={postings.map((row) => ({ id: row.id, label: row.title }))}
        />
      ) : null}
      <div className="space-y-3">
        <h2 className="text-base font-semibold">Applications</h2>
        {applications.length === 0 ? (
          <EmptyState title="No applications" description="Apply this candidate to an open posting." />
        ) : (
          applications.map((application) => (
            <div key={application.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium">{application.postingTitle}</p>
                <Badge>{hiringStatusLabel(application.stage)}</Badge>
                <span className="text-sm text-muted-foreground">
                  Applied {formatDate(application.appliedOn, dateFormat)}
                </span>
              </div>
              {canManage && !["HIRED", "REJECTED", "WITHDRAWN"].includes(application.stage) ? (
                <PipelineStageForm applicationId={application.id} stage={application.stage} />
              ) : null}
            </div>
          ))
        )}
      </div>
      <div className="space-y-3">
        <h2 className="text-base font-semibold">Interviews</h2>
        {candidateInterviews.length === 0 ? (
          <p className="text-sm text-muted-foreground">No interviews scheduled.</p>
        ) : (
          candidateInterviews.map((interview) => (
            <p key={interview.id} className="text-sm">
              {interview.interviewerFirstName} {interview.interviewerLastName} · {hiringStatusLabel(interview.status)}
              {interview.recommendation ? ` · ${hiringStatusLabel(interview.recommendation)}` : ""}
            </p>
          ))
        )}
      </div>
      {events.length > 0 ? (
        <div className="space-y-2">
          <h2 className="text-base font-semibold">Pipeline history</h2>
          {events.map((event) => (
            <p key={event.id} className="text-sm text-muted-foreground">
              {event.fromStage ? `${hiringStatusLabel(event.fromStage)} → ` : ""}
              {hiringStatusLabel(event.toStage)}
              {event.notes ? ` · ${event.notes}` : ""}
            </p>
          ))}
        </div>
      ) : null}
    </section>
  );
}

export default function CandidateDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CandidateDetailContent params={params} />
    </Suspense>
  );
}
