import { getCandidate, getOffer } from "@/db/queries/hiring";
import { readHiringFile } from "@/lib/document-storage";
import { hasPermission } from "@/lib/permission-check";
import { writeAuditLog } from "@/lib/audit";
import { limitSensitiveRequest } from "@/lib/sensitive-request";
import { getCurrentUser } from "@/lib/session";

export async function GET(
  request: Request,
  context: { params: Promise<{ kind: string; id: string }> },
) {
  const limited = limitSensitiveRequest(request, "hiring-download");
  if (limited) {
    return limited;
  }
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!hasPermission(user, "hiring.read") && !hasPermission(user, "hiring.manage")) {
    return new Response("Forbidden", { status: 403 });
  }

  const { kind, id } = await context.params;
  if (kind === "resume") {
    const candidate = await getCandidate(id);
    if (!candidate?.resumeStorageKey || !candidate.resumeFileName) {
      return new Response("Not found", { status: 404 });
    }
    const bytes = await readHiringFile(candidate.resumeStorageKey);
    await writeAuditLog({
      actorId: user.id,
      action: "hiring.resume_downloaded",
      entityType: "candidate",
      entityId: candidate.id,
    });
    return new Response(bytes, {
      headers: {
        "Content-Type": candidate.resumeMimeType ?? "application/octet-stream",
        "Content-Disposition": `attachment; filename="${candidate.resumeFileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  if (kind === "offer") {
    const offer = await getOffer(id);
    if (!offer?.letterStorageKey || !offer.letterFileName) {
      return new Response("Not found", { status: 404 });
    }
    const bytes = await readHiringFile(offer.letterStorageKey);
    await writeAuditLog({
      actorId: user.id,
      action: "hiring.offer_downloaded",
      entityType: "offer",
      entityId: offer.id,
    });
    return new Response(bytes, {
      headers: {
        "Content-Type": offer.letterMimeType ?? "application/octet-stream",
        "Content-Disposition": `attachment; filename="${offer.letterFileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
      },
    });
  }

  return new Response("Not found", { status: 404 });
}
