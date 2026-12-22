import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { SprintBoard } from "@/components/board/sprint-board";
import { WipLimitForm } from "@/components/board/wip-limit-form";
import { ProjectCreateIssueAction } from "@/components/projects/project-create-issue-action";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { buttonClassName } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listBoardIssues, listBoardWipLimits, listProjectBoardIssues } from "@/db/queries/board";
import {
  getProjectById,
  getProjectMembership,
  listProjectMembers,
  listWorkflowStatuses,
} from "@/db/queries/projects";
import { getActiveSprint } from "@/db/queries/sprints";
import { requirePageAccess } from "@/lib/page-access";
import { canManageSprints, canMoveBoardIssue, canViewProject } from "@/lib/project-access";
import { canUseKanbanBoard } from "@/lib/sprint-planning";
import { getProjectHierarchySnapshot } from "@/db/queries/issue-hierarchy";
import { attachHierarchyMeta } from "@/lib/issue-progress-view";
import { aggregateStoryPoints, capacityAggregationLabel, remainingStoryPoints } from "@/lib/capacity";

async function BoardContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["projects.read", "issues.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view this project."
        />
      </section>
    );
  }

  const { id } = await params;
  const project = await getProjectById(id);
  if (!project || project.archivedAt) {
    return (
      <section className="space-y-6">
        <PageHeader title="Project not found" />
        <EmptyState
          title="No project"
          description="This project does not exist or has been archived."
        />
      </section>
    );
  }

  const membership = await getProjectMembership(project.id, access.user.id);
  const memberRole = membership?.role ?? null;
  if (!canViewProject(access.user, memberRole)) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Project access required"
          description="Only project members or administrators can open this board."
        />
      </section>
    );
  }

  const [statuses, members, activeSprint, wipRows] = await Promise.all([
    listWorkflowStatuses(project.id),
    listProjectMembers(project.id),
    getActiveSprint(project.id),
    listBoardWipLimits(project.id),
  ]);
  const kanbanBoard = canUseKanbanBoard(project.methodology);
  const hierarchy = await getProjectHierarchySnapshot(project.id);
  const rawIssues = kanbanBoard
    ? await listProjectBoardIssues(project.id)
    : activeSprint
      ? await listBoardIssues(activeSprint.id)
      : [];
  const issues = attachHierarchyMeta(
    rawIssues,
    hierarchy.childrenByParent,
    hierarchy.progressById,
  );
  const movableIssueIds = issues
    .filter((issue) => canMoveBoardIssue(access.user, memberRole, issue))
    .map((issue) => issue.id);
  const wipLimits = Object.fromEntries(wipRows.map((row) => [row.statusId, row.wipLimit]));
  const remaining = remainingStoryPoints(issues, project.capacityAggregation);
  const scope = aggregateStoryPoints(issues, project.capacityAggregation);

  return (
    <section className="space-y-6">
      <PageHeader
        title={`${project.name} board`}
        description={
          kanbanBoard
            ? `${project.key} · Kanban board for all project work.`
            : activeSprint
              ? `${project.key} · ${activeSprint.name}`
              : `${project.key} · Start a sprint to use the active board.`
        }
        actions={
          <>
            <ProjectCreateIssueAction
              projectId={project.id}
              user={access.user}
              memberRole={memberRole}
            />
            <Link
              href={`/projects/${project.id}`}
              className={buttonClassName({ variant: "secondary" })}
            >
              Back to project
            </Link>
          </>
        }
      />
      <ProjectSectionNav projectId={project.id} current="board" />
      {!kanbanBoard && !activeSprint ? (
        <EmptyState
          title="No active sprint"
          description="Start a sprint from the backlog to populate the board."
          action={
            <Link href={`/projects/${project.id}/backlog`} className="underline">
              Open backlog
            </Link>
          }
        />
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {scope} story points in view · {remaining} remaining. {capacityAggregationLabel(project.capacityAggregation)}
          </p>
          {canManageSprints(access.user, memberRole) ? (
            <WipLimitForm
              projectId={project.id}
              statuses={statuses.map((status) => ({ id: status.id, name: status.name }))}
              limits={wipLimits}
            />
          ) : null}
          <SprintBoard
            projectId={project.id}
            issues={issues}
            statuses={statuses.map((status) => ({
              id: status.id,
              name: status.name,
              category: status.category,
              orderIndex: status.orderIndex,
              color: status.color,
            }))}
            assignees={members.map((member) => ({
              id: member.userId,
              label: member.employeeCode
                ? `${member.name} · ${member.employeeCode}`
                : member.name,
            }))}
            movableIssueIds={movableIssueIds}
            wipLimits={wipLimits}
          />
        </>
      )}
    </section>
  );
}

export default function ProjectBoardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BoardContent params={params} />
    </Suspense>
  );
}
