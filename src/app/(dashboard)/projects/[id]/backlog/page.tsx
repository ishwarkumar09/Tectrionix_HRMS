import { Suspense } from "react";
import Link from "next/link";
import { BacklogBoard } from "@/components/backlog/backlog-board";
import { SprintCreateForm } from "@/components/backlog/sprint-forms";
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

  const [sprints, issues, completed] = await Promise.all([
    listProjectSprints(project.id),
    listProjectPlanningIssues(project.id),
    listCompletedSprints(project.id),
  ]);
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
          <Link
            href={`/projects/${project.id}`}
            className="rounded-lg border border-border px-3 py-2 text-sm"
          >
            Back to project
          </Link>
        }
      />
      {manage ? <SprintCreateForm projectId={project.id} /> : null}
      <BacklogBoard
        projectId={project.id}
        issues={issues}
        sprints={sprints}
        historyBySprint={historyBySprint}
        canManage={manage}
        canMove={canMoveSprintIssues(access.user, memberRole)}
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
    <Suspense fallback={<p className="text-sm text-muted">Loading backlog...</p>}>
      <BacklogContent params={params} />
    </Suspense>
  );
}
