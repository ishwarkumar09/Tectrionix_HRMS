import { getExpenseClaim } from "@/db/queries/payroll";
import { readFinanceFile } from "@/lib/document-storage";
import { visibleEmployeeIds } from "@/lib/employee-access";
import { hasPermission } from "@/lib/permission-check";
import { writeAuditLog } from "@/lib/audit";
import { limitSensitiveRequest } from "@/lib/sensitive-request";
import { getCurrentUser } from "@/lib/session";
import { getEmployeeByUserId, listManagerLinks } from "@/db/queries/employees";

export async function GET(
  request: Request,
  context: { params: Promise<{ kind: string; id: string }> },
) {
  const limited = limitSensitiveRequest(request, "finance-download");
  if (limited) {
    return limited;
  }
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { kind, id } = await context.params;
  if (kind !== "expense") {
    return new Response("Not found", { status: 404 });
  }

  const claim = await getExpenseClaim(id);
  if (!claim?.receiptStorageKey || !claim.receiptFileName) {
    return new Response("Not found", { status: 404 });
  }

  const viewer = await getEmployeeByUserId(user.id);
  let canRead = viewer?.id === claim.employeeId || hasPermission(user, "expenses.manage");
  if (!canRead && hasPermission(user, "expenses.approve")) {
    const links = await listManagerLinks();
    const visible = visibleEmployeeIds(user, viewer?.id ?? null, links);
    canRead = visible === null || visible.has(claim.employeeId);
  }
  if (!canRead) {
    return new Response("Forbidden", { status: 403 });
  }

  const bytes = await readFinanceFile(claim.receiptStorageKey);
  await writeAuditLog({
    actorId: user.id,
    action: "expenses.receipt_downloaded",
    entityType: "expense_claim",
    entityId: claim.id,
  });
  return new Response(bytes, {
    headers: {
      "Content-Type": claim.receiptMimeType ?? "application/octet-stream",
      "Content-Disposition": `attachment; filename="${claim.receiptFileName.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
