import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { ProjectCreateForm } from "@/components/projects/project-forms";
import { DataTable } from "@/components/ui/data-table";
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
        actions={
          canCreateProject(access.user) ? (
            <ProjectCreateForm
              users={users.map((user) => ({
                userId: user.userId,
                label: `${employeeDisplayName(user)} · ${user.employeeCode}`,
              }))}
            />
          ) : null
        }
      />
      <DataTable
        tableId="projects"
        rows={projects}
        getRowKey={(row) => row.id}
        emptyTitle="No projects yet"
        emptyDescription="Projects you can access will appear here."
        emptyAction={
          canCreateProject(access.user) ? (
            <ProjectCreateForm
              users={users.map((user) => ({
                userId: user.userId,
                label: `${employeeDisplayName(user)} · ${user.employeeCode}`,
              }))}
            />
          ) : null
        }
        searchPlaceholder="Search project name or key"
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
            searchValue: (row) => row.key,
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
            searchValue: (row) => `${row.name} ${row.description ?? ""}`,
            sortValue: (row) => row.name,
          },
          {
            key: "lead",
            header: "Lead",
            render: (row) => row.leadName ?? "Not assigned",
            searchValue: (row) => row.leadName ?? "",
          },
        ]}
      />
    </section>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProjectsContent />
    </Suspense>
  );
}
