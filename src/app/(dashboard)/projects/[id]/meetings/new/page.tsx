import { Suspense } from "react";
import { MeetingCreateForm } from "@/components/meetings/meeting-forms";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { getProjectById, getProjectMembership, listProjectMembers } from "@/db/queries/projects";
import { listProjectSprints, listSprintIssues } from "@/db/queries/sprints";
import { getOrganizationTimezone } from "@/lib/organization";
import { requirePageAccess } from "@/lib/page-access";
import { canManageMeetings, canViewProject } from "@/lib/project-access";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function NewMeetingContent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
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
  const { id } = await params;
  const raw = await searchParams;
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
  if (!canViewProject(access.user, membership?.role ?? null) || !canManageMeetings(access.user, membership?.role ?? null)) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Meeting permission required" description="Only project contributors can schedule meetings." />
      </section>
    );
  }
  const [members, sprints, timezone] = await Promise.all([
    listProjectMembers(project.id),
    listProjectSprints(project.id),
    getOrganizationTimezone(),
  ]);
  const meetingType = firstValue(raw.type) ?? "GENERAL";
  const sprintId = firstValue(raw.sprintId) ?? "";
  const sprint = sprints.find((row) => row.id === sprintId);
  let agenda = "";
  if (sprint && meetingType === "SPRINT_REVIEW") {
    const issues = await listSprintIssues(sprint.id);
    const completed = issues.filter((issue) => issue.statusCategory === "DONE");
    const incomplete = issues.filter((issue) => issue.statusCategory !== "DONE");
    agenda = [
      `Sprint goal: ${sprint.goal ?? "Not set"}`,
      `Completed: ${completed.map((issue) => issue.issueKey).join(", ") || "None"}`,
      `Incomplete: ${incomplete.map((issue) => issue.issueKey).join(", ") || "None"}`,
    ].join("\n");
  }
  if (meetingType === "SPRINT_RETROSPECTIVE") {
    agenda = "What went well?\nWhat did not go well?\nWhat should improve?";
  }
  if (meetingType === "DAILY_STANDUP") {
    agenda = "Yesterday's progress\nToday's plan\nHelp needed";
  }
  if (sprint && meetingType === "SPRINT_PLANNING") {
    agenda = `Sprint goal: ${sprint.goal ?? "Not set"}\nReview backlog and capacity.`;
  }

  return (
    <section className="space-y-6">
      <PageHeader title="Schedule meeting" description={`${project.key} · Internal calendar works without an external provider.`} />
      <ProjectSectionNav projectId={project.id} current="meetings" />
      <MeetingCreateForm
        projectId={project.id}
        timezone={timezone}
        members={members.map((member) => ({ id: member.userId, label: member.name }))}
        sprints={sprints.map((sprintRow) => ({ id: sprintRow.id, name: sprintRow.name }))}
        defaults={{
          meetingType,
          sprintId,
          title: sprint ? `${sprint.name} ${meetingType.replaceAll("_", " ").toLowerCase()}` : undefined,
          agenda,
        }}
      />
    </section>
  );
}

export default function NewMeetingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewMeetingContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
