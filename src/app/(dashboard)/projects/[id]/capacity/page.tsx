import { Suspense } from "react";
import Link from "next/link";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { getProjectById, getProjectMembership } from "@/db/queries/projects";
import {
  getActiveSprint,
  listApprovedLeaveForUsers,
  listOrganizationHolidays,
  listProjectMemberCapacityPeople,
  listSprintIssues,
} from "@/db/queries/sprints";
import {
  aggregateStoryPoints,
  capacityAggregationLabel,
  countLeaveDays,
  memberCapacityHours,
  remainingStoryPoints,
  workingDates,
} from "@/lib/capacity";
import { requirePageAccess } from "@/lib/page-access";
import { canViewProject } from "@/lib/project-access";

async function CapacityContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["projects.read", "issues.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to view capacity." />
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
        <EmptyState title="Project access required" description="Only project members can open capacity planning." />
      </section>
    );
  }
  const sprint = await getActiveSprint(project.id);
  if (!sprint || !sprint.startDate || !sprint.endDate) {
    return (
      <section className="space-y-6">
        <PageHeader title={`${project.key} capacity`} description="Capacity uses the active sprint window." />
        <ProjectSectionNav projectId={project.id} current="capacity" />
        <EmptyState
          title="No active sprint"
          description="Start a sprint to calculate working days, leave, and committed story points."
          action={
            <Link href={`/projects/${project.id}/planning`} className="underline">
              Open planning
            </Link>
          }
        />
      </section>
    );
  }
  const [people, issues, holidays] = await Promise.all([
    listProjectMemberCapacityPeople(project.id),
    listSprintIssues(sprint.id),
    listOrganizationHolidays(sprint.startDate, sprint.endDate),
  ]);
  const working = workingDates({
    startDate: sprint.startDate,
    endDate: sprint.endDate,
    holidays: holidays.map((holiday) => holiday.holidayDate),
  });
  const leaveRows = await listApprovedLeaveForUsers(
    people.map((person) => person.userId),
    sprint.startDate,
    sprint.endDate,
  );
  const committed = aggregateStoryPoints(issues, project.capacityAggregation);
  const remaining = remainingStoryPoints(issues, project.capacityAggregation);

  return (
    <section className="space-y-6">
      <PageHeader
        title={`${project.key} capacity`}
        description={`${sprint.name}: ${committed} committed points, ${remaining} remaining. ${capacityAggregationLabel(project.capacityAggregation)}. Hours stay separate from story points.`}
      />
      <ProjectSectionNav projectId={project.id} current="capacity" />
      <p className="text-sm text-muted-foreground">
        Working days {working.length} from {sprint.startDate} to {sprint.endDate}, excluding weekends and organization holidays.
        Historical sprint commitment is not rewritten here.
      </p>
      <div className="overflow-x-auto rounded-2xl border border-border">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-border bg-hover">
            <tr>
              <th className="px-3 py-2">Member</th>
              <th className="px-3 py-2">Leave days</th>
              <th className="px-3 py-2">Capacity hours</th>
              <th className="px-3 py-2">Assigned points</th>
              <th className="px-3 py-2">Open issues</th>
            </tr>
          </thead>
          <tbody>
            {people.map((person) => {
              const leaveRanges = leaveRows
                .filter((row) => row.userId === person.userId)
                .map((row) => ({
                  startDate: row.startDate,
                  endDate: row.endDate,
                  isHalfDay: row.isHalfDay,
                }));
              const leaveDays = countLeaveDays({ workingDates: working, leaveRanges });
              const hours = memberCapacityHours({
                workingDayCount: working.length,
                leaveDays,
                dailyHours: 8,
                employmentType: person.employmentType,
              });
              const assigned = issues.filter((issue) => issue.assigneeId === person.userId);
              const points = assigned.reduce((total, issue) => total + (issue.storyPoints ?? 0), 0);
              return (
                <tr key={person.userId} className="border-b border-border">
                  <td className="px-3 py-2">{person.name}</td>
                  <td className="px-3 py-2">{leaveDays}</td>
                  <td className="px-3 py-2">{hours}</td>
                  <td className="px-3 py-2">{points}</td>
                  <td className="px-3 py-2">{assigned.filter((issue) => issue.statusCategory !== "DONE").length}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function ProjectCapacityPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CapacityContent params={params} />
    </Suspense>
  );
}
