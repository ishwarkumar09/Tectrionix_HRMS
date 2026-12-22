import { Suspense } from "react";
import Link from "next/link";
import { ReleaseCreateForm } from "@/components/delivery/delivery-forms";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { listProjectReleases, listReleaseIssues } from "@/db/queries/delivery";
import { getProjectById, getProjectMembership, listProjectMembers } from "@/db/queries/projects";
import { linkedWorkProgress } from "@/lib/delivery";
import { requirePageAccess } from "@/lib/page-access";
import { canManageProject, canViewProject } from "@/lib/project-access";

async function ReleasesContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["projects.read", "issues.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to view releases." />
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
        <EmptyState title="Project access required" description="Only project members can open releases." />
      </section>
    );
  }
  const [releases, members] = await Promise.all([listProjectReleases(project.id), listProjectMembers(project.id)]);
  const progress = await Promise.all(
    releases.map(async (release) => ({
      id: release.id,
      progress: linkedWorkProgress(await listReleaseIssues(release.id)),
    })),
  );
  const progressById = new Map(progress.map((row) => [row.id, row.progress]));
  const manage = canManageProject(access.user, membership?.role ?? null);

  return (
    <section className="space-y-6">
      <PageHeader
        title={`${project.key} releases`}
        description="Release progress counts linked work items once. Story points stay separate from logged hours."
      />
      <ProjectSectionNav projectId={project.id} current="releases" />
      {manage ? (
        <ReleaseCreateForm
          projectId={project.id}
          members={members.map((member) => ({ id: member.userId, label: member.name }))}
        />
      ) : null}
      {releases.length === 0 ? (
        <EmptyState title="No releases" description="Create a version to track included work, notes, and readiness." />
      ) : (
        <ul className="space-y-3">
          {releases.map((release) => {
            const stats = progressById.get(release.id);
            return (
              <li key={release.id} className="rounded-2xl border border-border p-4">
                <Link href={`/projects/${project.id}/releases/${release.id}`} className="font-medium underline">
                  {release.name} · {release.version}
                </Link>
                <p className="mt-1 text-sm text-muted-foreground">
                  {release.status} · {release.deploymentStatus.replaceAll("_", " ")} · {release.releaseDate ?? "No date"} ·{" "}
                  {stats ? `${stats.completed}/${stats.total} linked items done (${stats.percent}%)` : "No linked work"}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function ProjectReleasesPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReleasesContent params={params} />
    </Suspense>
  );
}
