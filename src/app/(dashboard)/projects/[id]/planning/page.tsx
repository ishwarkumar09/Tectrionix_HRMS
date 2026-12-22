import { Suspense } from "react";
import Link from "next/link";
import { SprintPlanningWorkspace } from "@/components/planning/sprint-planning-workspace";
import { ProjectCreateIssueAction } from "@/components/projects/project-create-issue-action";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { buttonClassName } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { getProjectById, getProjectMembership } from "@/db/queries/projects";
import {
  listApprovedLeaveForUsers,
  listOrganizationHolidays,
  listProjectMemberCapacityPeople,
  listProjectPlanningIssues,
  listProjectSprints,
} from "@/db/queries/sprints";
import {
  countLeaveDays,
  memberCapacityHours,
  workingDates,
} from "@/lib/capacity";
import { requirePageAccess } from "@/lib/page-access";
import { canManageSprints, canMoveSprintIssues, canViewProject } from "@/lib/project-access";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function PlanningContent({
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
  const project = await getProjectById(id);
  if (!project || project.archivedAt) {
    return (
      <section className="space-y-6">
        <PageHeader title="Project not found" />
        <EmptyState title="No project" description="This project does not exist or has been archived." />
      </section>
    );
  }

  const membership = await getProjectMembership(project.id, access.user.id);
  const memberRole = membership?.role ?? null;
  if (!canViewProject(access.user, memberRole)) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Project access required" description="Only project members can open sprint planning." />
      </section>
    );
  }

  const raw = await searchParams;
  const requestedSprintId = firstValue(raw.sprintId);
  const [sprints, issues, people] = await Promise.all([
    listProjectSprints(project.id),
    listProjectPlanningIssues(project.id),
    listProjectMemberCapacityPeople(project.id),
  ]);
  const sprint =
    sprints.find((row) => row.id === requestedSprintId) ??
    sprints.find((row) => row.status === "PLANNED") ??
    sprints.find((row) => row.status === "ACTIVE") ??
    null;

  if (!sprint) {
    return (
      <section className="space-y-6">
        <PageHeader title={`${project.name} planning`} description="Create a sprint from the backlog to plan capacity." />
        <ProjectSectionNav projectId={project.id} current="planning" />
        <EmptyState
          title="No sprint to plan"
          description="Create a planned sprint, then return here to assign backlog work against team capacity."
          action={
            <Link href={`/projects/${project.id}/backlog`} className="underline">
              Open backlog
            </Link>
          }
        />
      </section>
    );
  }

  const startDate = sprint.startDate ?? new Date().toISOString().slice(0, 10);
  const endDate = sprint.endDate ?? startDate;
  const holidays = await listOrganizationHolidays(startDate, endDate);
  const working = workingDates({
    startDate,
    endDate,
    holidays: holidays.map((holiday) => holiday.holidayDate),
  });
  const leaveRows = await listApprovedLeaveForUsers(
    people.map((person) => person.userId),
    startDate,
    endDate,
  );

  const capacityPeople = people.map((person) => {
    const leaveRanges = leaveRows
      .filter((row) => row.userId === person.userId)
      .map((row) => ({
        startDate: row.startDate,
        endDate: row.endDate,
        isHalfDay: row.isHalfDay,
      }));
    const leaveDays = countLeaveDays({ workingDates: working, leaveRanges });
    const assignedPoints = issues
      .filter((issue) => issue.sprintId === sprint.id && issue.assigneeId === person.userId)
      .reduce((total, issue) => total + (issue.storyPoints ?? 0), 0);
    return {
      userId: person.userId,
      name: person.name,
      role: person.role,
      workingDays: working.length,
      leaveDays,
      capacityHours: memberCapacityHours({
        workingDayCount: working.length,
        leaveDays,
        dailyHours: project.dailyHours,
        employmentType: person.employmentType,
      }),
      assignedPoints,
    };
  });

  return (
    <section className="space-y-6">
      <PageHeader
        title={`${project.name} sprint planning`}
        description={`${project.key} · ${sprint.name}`}
        actions={
          <>
            <ProjectCreateIssueAction projectId={project.id} user={access.user} memberRole={memberRole} />
            <Link href={`/projects/${project.id}/backlog`} className={buttonClassName({ variant: "secondary" })}>
              Backlog
            </Link>
            <Link
              href={`/projects/${project.id}/meetings/new?type=SPRINT_PLANNING&sprintId=${sprint.id}`}
              className={buttonClassName({ variant: "secondary" })}
            >
              Schedule planning
            </Link>
            <Link
              href={`/projects/${project.id}/meetings/new?type=SPRINT_REVIEW&sprintId=${sprint.id}`}
              className={buttonClassName({ variant: "secondary" })}
            >
              Schedule review
            </Link>
            <Link
              href={`/projects/${project.id}/meetings/new?type=SPRINT_RETROSPECTIVE&sprintId=${sprint.id}`}
              className={buttonClassName({ variant: "secondary" })}
            >
              Schedule retrospective
            </Link>
          </>
        }
      />
      <ProjectSectionNav projectId={project.id} current="planning" />
      <div className="flex flex-wrap gap-2 text-sm">
        {sprints
          .filter((row) => row.status === "PLANNED" || row.status === "ACTIVE")
          .map((row) => (
            <Link
              key={row.id}
              href={`/projects/${project.id}/planning?sprintId=${row.id}`}
              className={row.id === sprint.id ? "font-medium underline" : "underline"}
            >
              {row.name}
            </Link>
          ))}
      </div>
      <SprintPlanningWorkspace
        projectId={project.id}
        sprint={sprint}
        issues={issues}
        people={capacityPeople}
        canMove={canMoveSprintIssues(access.user, memberRole)}
        canManage={canManageSprints(access.user, memberRole)}
        capacityAggregation={project.capacityAggregation}
      />
    </section>
  );
}

export default function ProjectPlanningPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PlanningContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
