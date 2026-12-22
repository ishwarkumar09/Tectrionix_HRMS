import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { BacklogBoard } from "@/components/backlog/backlog-board";
import { SprintCreateForm } from "@/components/backlog/sprint-forms";
import { ProjectCreateIssueAction } from "@/components/projects/project-create-issue-action";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { buttonClassName } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getProjectById, getProjectMembership } from "@/db/queries/projects";
import {
  listCompletedSprints,
  listProjectPlanningIssues,
  listProjectSprints,
  listSprintHistory,
} from "@/db/queries/sprints";
import { requirePageAccess } from "@/lib/page-access";
import {
  canManageSprints,
  canMoveSprintIssues,
  canViewProject,
} from "@/lib/project-access";
import { getProjectHierarchySnapshot } from "@/db/queries/issue-hierarchy";
import { attachHierarchyMeta } from "@/lib/issue-progress-view";

async function BacklogContent({ params }: { params: Promise<{ id: string }> }) {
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
          description="Only project members or administrators can open this backlog."
        />
      </section>
    );
  }

  const [sprints, issues, completed, hierarchy] = await Promise.all([
    listProjectSprints(project.id),
    listProjectPlanningIssues(project.id),
    listCompletedSprints(project.id),
    getProjectHierarchySnapshot(project.id),
  ]);
  const planningIssues = attachHierarchyMeta(
    issues,
    hierarchy.childrenByParent,
    hierarchy.progressById,
  );
  const historyEntries = await Promise.all(
    completed.map(async (sprint) => [sprint.id, await listSprintHistory(sprint.id)] as const),
  );
  const historyBySprint = Object.fromEntries(historyEntries);
  const manage = canManageSprints(access.user, memberRole);

  return (
    <section className="space-y-6">
      <PageHeader
        title={`${project.name} backlog`}
        description={`${project.key} · Plan the active sprint, upcoming sprints, and remaining work.`}
        actions={
          <>
            <ProjectCreateIssueAction
              projectId={project.id}
              user={access.user}
              memberRole={memberRole}
            />
            {manage ? <SprintCreateForm projectId={project.id} /> : null}
            <Link
              href={`/projects/${project.id}`}
              className={buttonClassName({ variant: "secondary" })}
            >
              Back to project
            </Link>
          </>
        }
      />
      <ProjectSectionNav projectId={project.id} current="backlog" />
      <BacklogBoard
        projectId={project.id}
        issues={planningIssues}
        sprints={sprints}
        historyBySprint={historyBySprint}
        canManage={manage}
        canMove={canMoveSprintIssues(access.user, memberRole)}
        capacityAggregation={project.capacityAggregation}
      />
    </section>
  );
}

export default function ProjectBacklogPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BacklogContent params={params} />
    </Suspense>
  );
}
