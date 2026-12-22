import { getProjectAttachmentById } from "@/db/queries/collaboration";
import { getProjectMembership } from "@/db/queries/projects";
import { writeAuditLog } from "@/lib/audit";
import { readProjectFile } from "@/lib/document-storage";
import { canViewProject, isProjectAdmin } from "@/lib/project-access";
import { limitSensitiveRequest } from "@/lib/sensitive-request";
import { getCurrentUser } from "@/lib/session";
import { canAccessChannel } from "@/db/queries/collaboration";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const limited = limitSensitiveRequest(request, "project-file-download");
  if (limited) {
    return limited;
  }
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id } = await context.params;
  const file = await getProjectAttachmentById(id);
  if (!file) {
    return new Response("Not found", { status: 404 });
  }

  const membership = await getProjectMembership(file.projectId, user.id);
  if (!canViewProject(user, membership?.role ?? null)) {
    return new Response("Forbidden", { status: 403 });
  }
  if (file.channelId) {
    const channel = await canAccessChannel(file.channelId, user.id, isProjectAdmin(user));
    if (!channel) {
      return new Response("Forbidden", { status: 403 });
    }
  }

  try {
    const bytes = await readProjectFile(file.storageKey);
    await writeAuditLog({
      actorId: user.id,
      action: "project.file_downloaded",
      entityType: "project_attachment",
      entityId: file.id,
    });
    return new Response(bytes, {
      headers: {
        "Content-Type": file.mimeType,
        "Content-Disposition": `attachment; filename="${file.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("File is unavailable.", { status: 404 });
  }
}
