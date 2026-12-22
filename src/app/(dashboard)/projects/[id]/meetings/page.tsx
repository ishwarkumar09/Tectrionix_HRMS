import { Suspense } from "react";
import Link from "next/link";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { buttonClassName } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { listProjectMeetings } from "@/db/queries/meetings";
import { getProjectById, getProjectMembership } from "@/db/queries/projects";
import { formatZonedDateTime } from "@/lib/meeting-time";
import { requirePageAccess } from "@/lib/page-access";
import { canManageMeetings, canViewProject } from "@/lib/project-access";

async function MeetingsContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["projects.read", "issues.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to view this project." />
      </section>
    );
  }
  const { id } = await params;
  const project = await getProjectById(id);
  if (!project) {
    return (
      <section className="space-y-6">
        <PageHeader title="Project not found" />
        <EmptyState title="No project" description="This project does not exist." />
      </section>
    );
  }
  const membership = await getProjectMembership(project.id, access.user.id);
  if (!canViewProject(access.user, membership?.role ?? null)) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Project access required" description="Only project members can open meetings." />
      </section>
    );
  }
  const meetings = await listProjectMeetings(project.id);
  const manage = canManageMeetings(access.user, membership?.role ?? null);

  return (
    <section className="space-y-6">
      <PageHeader
        title={`${project.key} meetings`}
        description="Project meetings stay on the internal calendar unless an organizer connects Google or Microsoft."
        actions={
          manage ? (
            <Link href={`/projects/${project.id}/meetings/new`} className={buttonClassName()}>
              Schedule meeting
            </Link>
          ) : null
        }
      />
      <ProjectSectionNav projectId={project.id} current="meetings" />
      <p className="text-sm">
        <Link href="/calendars" className="underline">
          Calendar connections
        </Link>
      </p>
      {meetings.length === 0 ? (
        <EmptyState title="No meetings" description="Schedule a planning, standup, review, or general meeting." />
      ) : (
        <ul className="space-y-3">
          {meetings.map((meeting) => (
            <li key={meeting.id} className="rounded-2xl border border-border p-4">
              <Link href={`/projects/${project.id}/meetings/${meeting.id}`} className="font-medium underline">
                {meeting.title}
              </Link>
              <p className="mt-1 text-sm text-muted-foreground">
                {meeting.meetingType.replaceAll("_", " ")} · {meeting.status} ·{" "}
                {formatZonedDateTime(meeting.startsAt, meeting.timezone)} · {meeting.provider}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function ProjectMeetingsPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MeetingsContent params={params} />
    </Suspense>
  );
}
