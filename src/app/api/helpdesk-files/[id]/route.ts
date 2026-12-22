import { getHelpdeskAttachment, getHelpdeskTicket } from "@/db/queries/experience";
import { readHelpdeskFile } from "@/lib/document-storage";
import { canAccessHelpdeskTicket } from "@/lib/experience-access";
import { writeAuditLog } from "@/lib/audit";
import { limitSensitiveRequest } from "@/lib/sensitive-request";
import { getCurrentUser } from "@/lib/session";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const limited = limitSensitiveRequest(request, "helpdesk-download");
  if (limited) {
    return limited;
  }
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }
  const { id } = await context.params;
  const attachment = await getHelpdeskAttachment(id);
  if (!attachment) {
    return new Response("Not found", { status: 404 });
  }
  const ticket = await getHelpdeskTicket(attachment.ticketId);
  if (!ticket || !(await canAccessHelpdeskTicket(user, ticket))) {
    return new Response("Forbidden", { status: 403 });
  }
  try {
    const bytes = await readHelpdeskFile(attachment.storageKey);
    await writeAuditLog({
      actorId: user.id,
      action: "helpdesk.attachment_downloaded",
      entityType: "helpdesk_attachment",
      entityId: attachment.id,
    });
    return new Response(bytes, {
      headers: {
        "Content-Type": attachment.mimeType,
        "Content-Disposition": `attachment; filename="${attachment.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("Attachment is unavailable.", { status: 404 });
  }
}
