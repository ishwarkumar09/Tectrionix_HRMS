import {
  getCompanyDocument,
  getCompanyDocumentVersion,
  recordDocumentDownload,
} from "@/db/queries/experience";
import { writeAuditLog } from "@/lib/audit";
import { readCompanyDocument } from "@/lib/document-storage";
import { canReadCompanyDocument } from "@/lib/experience-access";
import { limitSensitiveRequest } from "@/lib/sensitive-request";
import { getCurrentUser } from "@/lib/session";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const limited = limitSensitiveRequest(request, "company-document-download");
  if (limited) {
    return limited;
  }
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }
  const { id } = await context.params;
  const version = await getCompanyDocumentVersion(id);
  if (!version) {
    return new Response("Not found", { status: 404 });
  }
  const document = await getCompanyDocument(version.documentId);
  if (!document || !canReadCompanyDocument(user, document)) {
    return new Response("Forbidden", { status: 403 });
  }
  try {
    const bytes = await readCompanyDocument(version.storageKey);
    await recordDocumentDownload({
      documentKind: "company_document",
      documentId: document.id,
      actorId: user.id,
    });
    await writeAuditLog({
      actorId: user.id,
      action: "documents.company_downloaded",
      entityType: "company_document",
      entityId: document.id,
    });
    return new Response(bytes, {
      headers: {
        "Content-Type": version.mimeType,
        "Content-Disposition": `attachment; filename="${version.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("Document file is unavailable.", { status: 404 });
  }
}
