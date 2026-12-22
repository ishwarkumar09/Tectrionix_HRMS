import { Suspense } from "react";
import Link from "next/link";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { DeleteSavedViewButton, SavedViewForm } from "@/components/views/saved-view-form";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { getProjectById, getProjectMembership } from "@/db/queries/projects";
import { listSavedViews } from "@/db/queries/views";
import { requirePageAccess } from "@/lib/page-access";
import { canViewProject } from "@/lib/project-access";
import { LIST_VIEW_COLUMNS, WORK_VIEW_TYPES } from "@/lib/project-constants";
import { workViewHref } from "@/lib/work-views";

async function FiltersContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess(["projects.read", "issues.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You do not have permission to view saved filters." />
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
  if (!canViewProject(access.user, membership?.role ?? null)) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Project access required" description="Only project members can open saved filters." />
      </section>
    );
  }
  const views = await listSavedViews(project.id, access.user.id);
  return (
    <section className="space-y-6">
      <PageHeader
        title={`${project.name} saved filters`}
        description="Saved filters reuse project saved views. Queries stay structured and never execute raw SQL."
      />
      <ProjectSectionNav projectId={project.id} current="filters" />
      <SavedViewForm
        projectId={project.id}
        viewType="list"
        queryConfig={{ view: "list" }}
        columns={[...LIST_VIEW_COLUMNS]}
      />
      {views.length === 0 ? (
        <EmptyState title="No saved filters" description="Save the current list filters to reuse them later." />
      ) : (
        <ul className="space-y-3">
          {views.map((view) => (
            <li key={view.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
              <div>
                <Link
                  href={workViewHref(project.id, {
                    view: WORK_VIEW_TYPES.includes(view.viewType as (typeof WORK_VIEW_TYPES)[number])
                      ? (view.viewType as (typeof WORK_VIEW_TYPES)[number])
                      : "list",
                    ...(view.queryConfig ?? {}),
                  })}
                  className="font-medium underline"
                >
                  {view.name}
                </Link>
                <p className="text-sm text-muted-foreground">
                  {view.viewType} · {view.visibility === "SHARED" ? "Shared" : "Private"}
                  {view.description ? ` · ${view.description}` : ""}
                </p>
              </div>
              <DeleteSavedViewButton projectId={project.id} viewId={view.id} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function ProjectFiltersPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <FiltersContent params={params} />
    </Suspense>
  );
}
