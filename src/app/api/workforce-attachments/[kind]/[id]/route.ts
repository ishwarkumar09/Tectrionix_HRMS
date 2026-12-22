import { getCorrectionRequestById } from "@/db/queries/attendance";
import { getLeaveRequestById } from "@/db/queries/leave";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";
import { readWorkforceAttachment } from "@/lib/document-storage";
import { canViewEmployee } from "@/lib/employee-access";
import { canReviewAttendanceCorrection } from "@/lib/attendance-corrections";
import { canReviewLeaveRequest } from "@/lib/leave-access";
import { writeAuditLog } from "@/lib/audit";
import { limitSensitiveRequest } from "@/lib/sensitive-request";
import { getCurrentUser } from "@/lib/session";

export async function GET(
  request: Request,
  context: { params: Promise<{ kind: string; id: string }> },
) {
  const limited = limitSensitiveRequest(request, "workforce-download");
  if (limited) {
    return limited;
  }
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }
  const { kind, id } = await context.params;
  const viewer = await getEmployeeByUserId(user.id);
  const links = await listManagerLinks();

  if (kind === "leave") {
    const request = await getLeaveRequestById(id);
    if (!request?.attachmentStorageKey || !request.attachmentFileName) {
      return new Response("Not found", { status: 404 });
    }
    const canView =
      viewer?.id === request.employeeId ||
      canReviewLeaveRequest(
        user,
        request.employeeId,
        "",
        viewer?.id ?? null,
        links,
      ) ||
      canViewEmployee(user, request.employeeId, viewer?.id ?? null, links);
    if (!canView) {
      return new Response("Forbidden", { status: 403 });
    }
    const bytes = await readWorkforceAttachment(request.attachmentStorageKey);
    await writeAuditLog({
      actorId: user.id,
      action: "leave.attachment_downloaded",
      entityType: "leave_request",
      entityId: request.id,
    });
    return new Response(bytes, {
      headers: {
        "Content-Type": request.attachmentMimeType ?? "application/octet-stream",
        "Content-Disposition": `attachment; filename="${request.attachmentFileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  if (kind === "correction") {
    const request = await getCorrectionRequestById(id);
    if (!request?.attachmentStorageKey || !request.attachmentFileName) {
      return new Response("Not found", { status: 404 });
    }
    const canView =
      viewer?.id === request.employeeId ||
      canReviewAttendanceCorrection(
        user,
        request.employeeId,
        "",
        viewer?.id ?? null,
        links,
      );
    if (!canView) {
      return new Response("Forbidden", { status: 403 });
    }
    const bytes = await readWorkforceAttachment(request.attachmentStorageKey);
    await writeAuditLog({
      actorId: user.id,
      action: "attendance.attachment_downloaded",
      entityType: "attendance_correction",
      entityId: request.id,
    });
    return new Response(bytes, {
      headers: {
        "Content-Type": request.attachmentMimeType ?? "application/octet-stream",
        "Content-Disposition": `attachment; filename="${request.attachmentFileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  return new Response("Not found", { status: 404 });
}
