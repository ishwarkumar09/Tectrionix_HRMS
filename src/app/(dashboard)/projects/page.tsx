import { Suspense } from "react";
import Link from "next/link";
import { ProjectCreateForm } from "@/components/projects/project-forms";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listAssignableUsers, listProjectsForUser } from "@/db/queries/projects";
import { canCreateProject, isProjectAdmin } from "@/lib/project-access";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { requirePageAccess } from "@/lib/page-access";

async function ProjectsContent() {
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

  const [projects, users] = await Promise.all([
    listProjectsForUser(access.user.id, isProjectAdmin(access.user)),
    listAssignableUsers(),
  ]);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Projects"
        description="Create projects, manage members, and track issues."
      />
      {canCreateProject(access.user) ? (
        <ProjectCreateForm
          users={users.map((user) => ({
            userId: user.userId,
            label: `${employeeDisplayName(user)} · ${user.employeeCode}`,
          }))}
        />
      ) : null}
      {projects.length === 0 ? (
        <EmptyState
          title="No projects yet"
          description="Projects you can access will appear here."
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {projects.map((project) => (
            <li key={project.id}>
              <Link
                href={`/projects/${project.id}`}
                className="block rounded-2xl border border-border bg-card p-5"
              >
                <p className="text-sm text-muted-foreground">{project.key}</p>
                <h2 className="text-lg font-semibold">{project.name}</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {project.description ?? "No description"}
                </p>
                <p className="mt-2 text-sm">Lead: {project.leadName ?? "Unassigned"}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading projects...</p>}>
      <ProjectsContent />
    </Suspense>
  );
}
