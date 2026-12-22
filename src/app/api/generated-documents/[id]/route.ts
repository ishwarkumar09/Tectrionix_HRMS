import { getGeneratedDocument, recordDocumentDownload } from "@/db/queries/experience";
import { writeAuditLog } from "@/lib/audit";
import { readGeneratedDocument } from "@/lib/document-storage";
import { canReadGeneratedDocument } from "@/lib/experience-access";
import { limitSensitiveRequest } from "@/lib/sensitive-request";
import { getCurrentUser } from "@/lib/session";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const limited = limitSensitiveRequest(request, "generated-document-download");
  if (limited) {
    return limited;
  }
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }
  const { id } = await context.params;
  const document = await getGeneratedDocument(id);
  if (!document || !(await canReadGeneratedDocument(user, document))) {
    return new Response("Forbidden", { status: 403 });
  }
  try {
    const bytes = await readGeneratedDocument(document.storageKey);
    await recordDocumentDownload({
      documentKind: "generated_document",
      documentId: document.id,
      actorId: user.id,
    });
    await writeAuditLog({
      actorId: user.id,
      action: "documents.generated_downloaded",
      entityType: "generated_document",
      entityId: document.id,
    });
    return new Response(bytes, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${document.title.replace(/[^A-Za-z0-9._-]/g, "_")}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("Document file is unavailable.", { status: 404 });
  }
}
