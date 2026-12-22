import { getEmployeeByUserId } from "@/db/queries/employees";
import type { getCompanyDocument, getGeneratedDocument, getHelpdeskTicket } from "@/db/queries/experience";
import { hasPermission } from "@/lib/permission-check";

type Actor = { id: string; permissions: readonly string[] };

export async function canAccessHelpdeskTicket(
  actor: Actor,
  ticket: NonNullable<Awaited<ReturnType<typeof getHelpdeskTicket>>>,
) {
  const viewer = await getEmployeeByUserId(actor.id);
  if (ticket.employeeId === viewer?.id) {
    return true;
  }
  if (ticket.isConfidential) {
    return hasPermission(actor, "helpdesk.confidential");
  }
  return hasPermission(actor, "helpdesk.manage");
}

export function canReadCompanyDocument(
  actor: Actor,
  document: NonNullable<Awaited<ReturnType<typeof getCompanyDocument>>>,
) {
  if (document.isArchived) {
    return false;
  }
  if (hasPermission(actor, "documents.company_manage")) {
    return true;
  }
  return (
    hasPermission(actor, "documents.company_read") &&
    document.visibility === "ORGANIZATION"
  );
}

export async function canReadGeneratedDocument(
  actor: Actor,
  document: NonNullable<Awaited<ReturnType<typeof getGeneratedDocument>>>,
) {
  if (hasPermission(actor, "documents.generate")) {
    return true;
  }
  const viewer = await getEmployeeByUserId(actor.id);
  return (
    viewer?.id === document.employeeId &&
    (document.status === "APPROVED" || document.status === "SIGNED")
  );
}
