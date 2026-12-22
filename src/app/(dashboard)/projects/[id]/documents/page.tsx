import { Suspense } from "react";
import { AttachmentUploadForm } from "@/components/collaboration/collaboration-forms";
import { ProjectSectionNav } from "@/components/projects/project-section-nav";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { PageSkeleton } from "@/components/ui/skeleton";
import { listProjectAttachments } from "@/db/queries/collaboration";
import { getProjectById, getProjectMembership } from "@/db/queries/projects";
import { requirePageAccess } from "@/lib/page-access";
import { canViewProject } from "@/lib/project-access";

async function DocumentsContent({ params }: { params: Promise<{ id: string }> }) {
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
        <EmptyState title="Project access required" description="Only project members can open project documents." />
      </section>
    );
  }

  const attachments = await listProjectAttachments(project.id);

  return (
    <section className="space-y-6">
      <PageHeader
        title={`${project.key} documents`}
        description="Project files stay private and are downloaded through an authorized route."
      />
      <ProjectSectionNav projectId={project.id} current="documents" />
      <AttachmentUploadForm projectId={project.id} />
      {attachments.length === 0 ? (
        <EmptyState title="No documents" description="Upload a project file to share it with members." />
      ) : (
        <ul className="space-y-2">
          {attachments.map((file) => (
            <li key={file.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3 text-sm">
              <div>
                <p className="font-medium">{file.fileName}</p>
                <p className="text-muted-foreground">
                  {file.description ?? "No description"} · {Math.ceil(file.byteSize / 1024)} KB
                </p>
              </div>
              <a className="underline" href={`/api/project-files/${file.id}`}>
                Download
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function ProjectDocumentsPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DocumentsContent params={params} />
    </Suspense>
  );
}
