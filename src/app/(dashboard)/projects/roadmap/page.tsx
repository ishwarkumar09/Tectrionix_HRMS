import { Suspense } from "react";
import Link from "next/link";
import { TimelineBoard } from "@/components/views/timeline-board";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { listAccessibleProjectLinks, listRoadmapEpics, listRoadmapProjects } from "@/db/queries/views";
import {
  listAccessibleInitiatives,
  listInitiativeEpics,
  listInitiativeProjects,
  listRoadmapMilestones,
  listRoadmapReleases,
} from "@/db/queries/delivery";
import { requirePageAccess } from "@/lib/page-access";
import { detectDependencyCycles, finishToStartEdges, timelineRange } from "@/lib/schedule";

async function RoadmapContent() {
  const access = await requirePageAccess(["projects.read", "issues.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to view roadmaps." />
      </section>
    );
  }

  const projects = await listRoadmapProjects(access.user);
  const projectIds = projects.map((project) => project.id);
  const [epics, links, releases, milestones, initiatives] = await Promise.all([
    listRoadmapEpics(projectIds),
    listAccessibleProjectLinks(projectIds),
    listRoadmapReleases(projectIds),
    listRoadmapMilestones(projectIds),
    listAccessibleInitiatives(projectIds),
  ]);
  const initiativeIds = initiatives.map((initiative) => initiative.id);
  const [initiativeProjectRows, initiativeEpicRows] = await Promise.all([
    listInitiativeProjects(initiativeIds),
    listInitiativeEpics(initiativeIds),
  ]);
  const range = timelineRange(
    [
      ...projects.map((project) => ({
        id: project.id,
        issueKey: project.key,
        parentId: null,
        startDate: project.startDate,
        dueDate: project.targetEndDate ?? project.deadline,
      })),
      ...epics.map((epic) => ({ ...epic, parentId: null })),
    ],
    new Date().toISOString().slice(0, 10),
    new Date().toISOString().slice(0, 10),
  );
  const cycles = detectDependencyCycles(finishToStartEdges(links));

  return (
    <section className="space-y-6">
      <PageHeader
        title="Cross-project roadmap"
        description="Visible projects, initiatives, epics, releases, and milestones. Private projects stay hidden."
      />
      {cycles.length > 0 ? <p className="text-sm">Circular dependencies were found in visible project links.</p> : null}
      {initiatives.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-sm font-medium">Initiatives</h2>
          {initiatives.map((initiative) => {
            const linkedProjects = initiativeProjectRows
              .filter((row) => row.initiativeId === initiative.id)
              .map((row) => projects.find((project) => project.id === row.projectId)?.key)
              .filter(Boolean);
            const linkedEpics = initiativeEpicRows.filter((row) => row.initiativeId === initiative.id);
            return (
              <article key={initiative.id} className="rounded-2xl border border-border p-4">
                <p className="font-medium">{initiative.name}</p>
                <p className="text-sm text-muted-foreground">
                  {initiative.status} · {initiative.startDate ?? "No start"} → {initiative.targetDate ?? "No target"} ·{" "}
                  {linkedProjects.join(", ") || "No visible projects"}
                </p>
                {linkedEpics.length > 0 ? (
                  <p className="mt-1 text-sm">{linkedEpics.map((epic) => epic.issueKey).join(", ")}</p>
                ) : null}
              </article>
            );
          })}
        </section>
      ) : null}
      {projects.length === 0 ? (
        <EmptyState title="No projects" description="You do not have access to any active projects." />
      ) : (
        <div className="space-y-6">
          {projects.map((project) => {
            const projectEpics = epics.filter((epic) => epic.projectId === project.id);
            const projectReleases = releases.filter((release) => release.projectId === project.id);
            const projectMilestones = milestones.filter((milestone) => milestone.projectId === project.id);
            return (
              <article key={project.id} className="space-y-3 rounded-2xl border border-border bg-card p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-medium">
                      {project.key} · {project.name}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {project.startDate ?? "No start"} → {project.targetEndDate ?? project.deadline ?? "No end"} · {project.status}
                    </p>
                  </div>
                  <Link href={`/projects/${project.id}/views?view=roadmap`} className="text-sm underline">
                    Open project roadmap
                  </Link>
                </div>
                {projectReleases.length > 0 ? (
                  <p className="text-sm">
                    Releases: {projectReleases.map((release) => `${release.version} (${release.status})`).join(", ")}
                  </p>
                ) : null}
                {projectMilestones.length > 0 ? (
                  <p className="text-sm">
                    Milestones: {projectMilestones.map((milestone) => `${milestone.name} · ${milestone.dueDate ?? "no date"}`).join(", ")}
                  </p>
                ) : null}
                {projectEpics.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No epics in this project.</p>
                ) : (
                  <TimelineBoard
                    issues={projectEpics.map((epic) => ({
                      id: epic.id,
                      issueKey: epic.issueKey,
                      title: epic.title,
                      startDate: epic.startDate,
                      dueDate: epic.dueDate,
                      type: epic.type,
                      assigneeName: epic.assigneeName,
                    }))}
                    rangeStart={range.startDate}
                    rangeEnd={range.endDate}
                    canEdit={false}
                  />
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default function CrossProjectRoadmapPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RoadmapContent />
    </Suspense>
  );
}
