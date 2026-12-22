import { getEmployeeDocument } from "@/db/queries/employee-profile";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { readPrivateDocument } from "@/lib/document-storage";
import { canViewEmployee } from "@/lib/employee-access";
import { canReadEmployeeDocuments } from "@/lib/employee-field-access";
import { writeAuditLog } from "@/lib/audit";
import { limitSensitiveRequest } from "@/lib/sensitive-request";
import { getCurrentUser } from "@/lib/session";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const limited = limitSensitiveRequest(request, "document-download");
  if (limited) {
    return limited;
  }
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id } = await context.params;
  const document = await getEmployeeDocument(id);
  if (!document || document.isArchived) {
    return new Response("Not found", { status: 404 });
  }

  const viewer = await getEmployeeByUserId(user.id);
  const links = await listManagerLinks();
  const canView = canViewEmployee(
    user,
    document.employeeId,
    viewer?.id ?? null,
    links,
  );
  if (
    !canReadEmployeeDocuments(
      user,
      document.employeeId,
      viewer?.id ?? null,
      canView,
    )
  ) {
    return new Response("Forbidden", { status: 403 });
  }

  try {
    const bytes = await readPrivateDocument(document.storageKey);
    await writeAuditLog({
      actorId: user.id,
      action: "employee.document_downloaded",
      entityType: "employee_document",
      entityId: document.id,
    });
    return new Response(bytes, {
      headers: {
        "Content-Type": document.mimeType,
        "Content-Disposition": `attachment; filename="${document.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("Document file is unavailable.", { status: 404 });
  }
}
