import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { ProjectCreateForm } from "@/components/projects/project-forms";
import { ProjectFavoriteButton } from "@/components/projects/project-favorite-button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { filterControlClassName } from "@/components/ui/field";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { buttonClassName } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { listAssignableUsers } from "@/db/queries/projects";
import { listPortfolioProjects, listProjectTemplates } from "@/db/queries/work";
import { listBusinessUnits } from "@/db/queries/org-structure";
import { listDepartments } from "@/db/queries/departments";
import { canCreateProject } from "@/lib/project-access";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { requirePageAccess } from "@/lib/page-access";
import { PORTFOLIO_SCOPES } from "@/lib/project-constants";
import { portfolioQuerySchema } from "@/lib/validators/projects";
import { projectStatusLabel, projectTypeLabel } from "@/lib/status-labels";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

const SCOPE_LABELS: Record<(typeof PORTFOLIO_SCOPES)[number], string> = {
  all: "All projects",
  mine: "My projects",
  managed: "Projects I manage",
  contributing: "Projects I contribute to",
  archived: "Archived",
  completed: "Completed",
  on_hold: "On hold",
  draft: "Draft",
  favorites: "Favorites",
  recent: "Recently viewed",
};

async function ProjectsContent({ searchParams }: { searchParams: SearchParams }) {
  const access = await requirePageAccess(["projects.read"]);
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState
          title="Permission required"
          description="You do not have permission to view projects."
        />
      </section>
    );
  }

  const raw = await searchParams;
  const parsed = portfolioQuerySchema.safeParse({
    scope: firstValue(raw.scope) ?? "all",
    view: firstValue(raw.view) ?? "table",
    q: firstValue(raw.q) ?? "",
  });
  const filters = parsed.success ? parsed.data : portfolioQuerySchema.parse({});

  const [projects, users, templates, departments, businessUnits] = await Promise.all([
    listPortfolioProjects({ user: access.user, scope: filters.scope, q: filters.q }),
    listAssignableUsers(),
    listProjectTemplates(),
    listDepartments(),
    listBusinessUnits(),
  ]);

  const userOptions = users.map((user) => ({
    userId: user.userId,
    label: `${employeeDisplayName(user)} · ${user.employeeCode}`,
  }));

  return (
    <section className="space-y-6">
      <PageHeader
        title="Projects"
        description="Portfolio of projects you can access. Metrics and membership stay scoped to each project."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/projects/roadmap" className={buttonClassName({ variant: "secondary" })}>
              Roadmap
            </Link>
            {canCreateProject(access.user) ? (
            <ProjectCreateForm
              users={userOptions}
              templates={templates.map((template) => ({
                id: template.id,
                label: template.name,
              }))}
              departments={departments.map((department) => ({
                id: department.id,
                label: department.name,
              }))}
              businessUnits={businessUnits.map((unit) => ({
                id: unit.id,
                label: unit.name,
              }))}
            />
            ) : null}
          </div>
        }
      />
      <form>
        <FilterBar>
          <select
            name="scope"
            defaultValue={filters.scope}
            aria-label="Portfolio scope"
            className={filterControlClassName}
          >
            {PORTFOLIO_SCOPES.map((scope) => (
              <option key={scope} value={scope}>
                {SCOPE_LABELS[scope]}
              </option>
            ))}
          </select>
          <select
            name="view"
            defaultValue={filters.view}
            aria-label="Portfolio view"
            className={filterControlClassName}
          >
            <option value="table">Table</option>
            <option value="cards">Cards</option>
          </select>
          <input
            name="q"
            defaultValue={filters.q}
            placeholder="Search project name or key"
            aria-label="Search project name or key"
            className={filterControlClassName}
          />
          <button type="submit" className={buttonClassName({ variant: "secondary", className: "shrink-0" })}>
            Apply
          </button>
        </FilterBar>
      </form>
      {projects.length === 0 ? (
        <EmptyState
          title="No projects in this view"
          description="Projects you can access will appear here."
        />
      ) : filters.view === "cards" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <article key={project.id} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Link href={`/projects/${project.id}`} className="font-medium underline">
                    {project.key} · {project.name}
                  </Link>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {project.description ?? "No description"}
                  </p>
                </div>
                <ProjectFavoriteButton projectId={project.id} favorite={project.favorite} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge>{projectStatusLabel(project.status)}</Badge>
                <Badge>{projectTypeLabel(project.projectType)}</Badge>
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                Lead: {project.leadName ?? "Not assigned"}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <DataTable
          tableId="projects"
          rows={projects}
          getRowKey={(row) => row.id}
          emptyTitle="No projects yet"
          emptyDescription="Projects you can access will appear here."
          enableSearch={false}
          columns={[
            {
              key: "key",
              header: "Key",
              hideable: false,
              render: (row) => (
                <Link href={`/projects/${row.id}`} className="font-medium underline">
                  {row.key}
                </Link>
              ),
              sortValue: (row) => row.key,
            },
            {
              key: "name",
              header: "Project",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.name}</p>
                  <p className="text-muted-foreground">{row.description ?? "No description"}</p>
                </div>
              ),
              sortValue: (row) => row.name,
            },
            {
              key: "status",
              header: "Status",
              render: (row) => <Badge>{projectStatusLabel(row.status)}</Badge>,
            },
            {
              key: "type",
              header: "Type",
              render: (row) => projectTypeLabel(row.projectType),
            },
            {
              key: "lead",
              header: "Lead",
              render: (row) => row.leadName ?? "Not assigned",
            },
            {
              key: "favorite",
              header: "Favorite",
              render: (row) => (
                <ProjectFavoriteButton projectId={row.id} favorite={row.favorite} />
              ),
            },
          ]}
        />
      )}
    </section>
  );
}

export default function ProjectsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProjectsContent searchParams={searchParams} />
    </Suspense>
  );
}
