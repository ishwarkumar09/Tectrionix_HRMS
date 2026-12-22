import { Suspense } from "react";
import Link from "next/link";
import {
  ConvertActionItemButton,
  LinkMeetingIssueForm,
  MeetingActionItemForm,
  MeetingEditForm,
  MeetingNotesForm,
  MeetingRsvpForm,
  MeetingStatusButtons,
  RetrySyncButton,
} from "@/components/meetings/meeting-forms";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  getMeetingById,
  getMeetingEventMapping,
  getMeetingNotes,
  listMeetingActionItems,
  listMeetingAttendees,
  listMeetingIssues,
} from "@/db/queries/meetings";
import { getProjectById, getProjectMembership, listProjectMembers } from "@/db/queries/projects";
import { listWorkViewIssues } from "@/db/queries/views";
import { listSprintIssues } from "@/db/queries/sprints";
import { formatDateTimeLocal, formatZonedDateTime } from "@/lib/meeting-time";
import { requirePageAccess } from "@/lib/page-access";
import { canManageMeetings, canViewProject } from "@/lib/project-access";
import { projectIssueHref } from "@/lib/project-issue-href";

async function MeetingDetailContent({
  params,
}: {
  params: Promise<{ id: string; meetingId: string }>;
}) {
  const access = await requirePageAccess(["projects.read", "issues.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to view this project." />
      </section>
    );
  }
  const { id, meetingId } = await params;
  const project = await getProjectById(id);
  const meeting = await getMeetingById(meetingId);
  if (!project || !meeting || meeting.projectId !== project.id) {
    return (
      <section className="space-y-6">
        <PageHeader title="Meeting not found" />
        <EmptyState title="No meeting" description="This meeting does not exist in the project." />
      </section>
    );
  }
  const membership = await getProjectMembership(project.id, access.user.id);
  if (!canViewProject(access.user, membership?.role ?? null)) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Project access required" description="Only project members can open this meeting." />
      </section>
    );
  }
  const [attendees, notes, actionItems, linkedIssues, members, issues, mapping] = await Promise.all([
    listMeetingAttendees(meeting.id),
    getMeetingNotes(meeting.id),
    listMeetingActionItems(meeting.id),
    listMeetingIssues(meeting.id),
    listProjectMembers(project.id),
    listWorkViewIssues(project.id),
    meeting.provider === "INTERNAL" ? Promise.resolve(null) : getMeetingEventMapping(meeting.id, meeting.provider),
  ]);
  const reviewIssues = meeting.sprintId && meeting.meetingType === "SPRINT_REVIEW" ? await listSprintIssues(meeting.sprintId) : [];
  const manage = canManageMeetings(access.user, membership?.role ?? null);
  const invited = attendees.some((row) => row.userId === access.user.id);

  return (
    <section className="space-y-6">
      <PageHeader
        title={meeting.title}
        description={`${meeting.meetingType.replaceAll("_", " ")} · ${formatZonedDateTime(meeting.startsAt, meeting.timezone)}`}
      />
      <ProjectSectionNav projectId={project.id} current="meetings" />
      <div className="flex flex-wrap gap-2">
        <Badge>{meeting.status}</Badge>
        <Badge>{meeting.provider}</Badge>
        {mapping ? <Badge>{mapping.syncStatus}</Badge> : null}
      </div>
      {meeting.meetingUrl ? (
        <p className="text-sm">
          <a href={meeting.meetingUrl} className="underline" target="_blank" rel="noreferrer">
            Join meeting
          </a>
        </p>
      ) : null}
      {meeting.agenda ? <p className="whitespace-pre-wrap text-sm">{meeting.agenda}</p> : null}
      {mapping?.lastError ? <p className="text-sm text-danger">{mapping.lastError}</p> : null}
      {manage && mapping?.syncStatus === "FAILED" ? <RetrySyncButton meetingId={meeting.id} /> : null}
      {invited ? <MeetingRsvpForm meetingId={meeting.id} /> : null}
      {manage ? <MeetingStatusButtons meetingId={meeting.id} /> : null}
      {manage && meeting.status === "SCHEDULED" ? (
        <MeetingEditForm
          meetingId={meeting.id}
          projectId={project.id}
          timezone={meeting.timezone}
          title={meeting.title}
          startsAt={formatDateTimeLocal(meeting.startsAt, meeting.timezone)}
          endsAt={formatDateTimeLocal(meeting.endsAt, meeting.timezone)}
          location={meeting.location}
          agenda={meeting.agenda}
          meetingUrl={meeting.meetingUrl}
          meetingType={meeting.meetingType}
          sprintId={meeting.sprintId}
          provider={meeting.provider}
          description={meeting.description}
        />
      ) : null}

      <section className="space-y-2">
        <h2 className="text-base font-semibold">Attendees</h2>
        <ul className="text-sm">
          {attendees.map((attendee) => (
            <li key={attendee.userId}>
              {attendee.name} · {attendee.rsvp}
            </li>
          ))}
        </ul>
      </section>

      {reviewIssues.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-base font-semibold">Sprint review pack</h2>
          <p className="text-sm text-muted-foreground">Completed and incomplete work is prepared from the sprint. Issues are not auto-completed.</p>
          <ul className="text-sm">
            {reviewIssues.map((issue) => (
              <li key={issue.id}>
                <Link href={projectIssueHref(project.id, issue.id)} className="underline">
                  {issue.issueKey} · {issue.title}
                </Link>{" "}
                · {issue.statusName}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-base font-semibold">Notes</h2>
        {manage ? (
          <MeetingNotesForm
            meetingId={meeting.id}
            discussion={notes?.discussion}
            decisions={notes?.decisions}
            blockers={notes?.blockers}
          />
        ) : (
          <div className="space-y-2 text-sm">
            <p>{notes?.discussion ?? "No discussion notes."}</p>
            <p>{notes?.decisions ?? "No decisions."}</p>
            <p>{notes?.blockers ?? "No blockers."}</p>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold">Action items</h2>
        {manage ? (
          <MeetingActionItemForm
            meetingId={meeting.id}
            members={members.map((member) => ({ id: member.userId, label: member.name }))}
          />
        ) : null}
        <ul className="space-y-2 text-sm">
          {actionItems.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-border p-3">
              <span>{item.title}</span>
              {item.convertedIssueId ? (
                <Link href={projectIssueHref(project.id, item.convertedIssueId)} className="underline">
                  Converted issue
                </Link>
              ) : manage ? (
                <ConvertActionItemButton actionItemId={item.id} />
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-semibold">Linked issues</h2>
        {manage ? (
          <LinkMeetingIssueForm
            meetingId={meeting.id}
            issues={issues.map((issue) => ({ id: issue.id, label: `${issue.issueKey} · ${issue.title}` }))}
          />
        ) : null}
        <ul className="text-sm">
          {linkedIssues.map((issue) => (
            <li key={issue.issueId}>
              <Link href={projectIssueHref(project.id, issue.issueId)} className="underline">
                {issue.issueKey} · {issue.title}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}

export default function MeetingDetailPage({
  params,
}: {
  params: Promise<{ id: string; meetingId: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MeetingDetailContent params={params} />
    </Suspense>
  );
}
