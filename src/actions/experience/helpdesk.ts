"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  helpdeskAttachments,
  helpdeskComments,
  helpdeskTickets,
  knowledgeArticles,
} from "@/db/schema";
import { getEmployeeByUserId, getEmployeeRecord } from "@/db/queries/employees";
import {
  countHelpdeskTickets,
  getHelpdeskTicket,
  getKnowledgeArticle,
  getSlaPolicyByPriority,
  listOverdueHelpdeskTickets,
} from "@/db/queries/experience";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import {
  isAllowedDocumentMime,
  MAX_DOCUMENT_BYTES,
  saveHelpdeskFile,
} from "@/lib/document-storage";
import { addHours, nextTicketNumber } from "@/lib/experience-constants";
import { notificationDedupeKey, writeNotification } from "@/lib/notifications";
import { hasPermission, requireAnyPermission, requirePermission } from "@/lib/permissions";
import {
  knowledgeWriteSchema,
  ticketCommentSchema,
  ticketUpdateSchema,
  ticketWriteSchema,
} from "@/lib/validators/experience";

function revalidateHelpdesk(id?: string) {
  revalidatePath("/helpdesk/my-tickets");
    revalidatePath("/helpdesk/tickets");
  revalidatePath("/helpdesk/knowledge");
  revalidatePath("/experience/reports");
  if (id) {
    revalidatePath(`/helpdesk/tickets/${id}`);
  }
}

export async function canAccessTicket(
  actor: { id: string; permissions: readonly string[] },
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

export async function createTicketAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("helpdesk.create");
    const parsed = ticketWriteSchema.safeParse({
      categoryId: formData.get("categoryId") ?? "",
      subject: formData.get("subject"),
      description: formData.get("description"),
      priority: formData.get("priority"),
      isConfidential: formData.get("isConfidential") === "on",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid ticket.");
    }
    const employee = await getEmployeeByUserId(actor.id);
    if (!employee) {
      return fail("A linked employee record is required.");
    }
    const file = formData.get("file");
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_DOCUMENT_BYTES) {
        return fail("Attachments must be 10 MB or smaller.");
      }
      if (!isAllowedDocumentMime(file.type)) {
        return fail("Attachments must be PDF, JPEG, PNG, or WebP.");
      }
    }
    const sla = await getSlaPolicyByPriority(parsed.data.priority);
    const now = new Date();
    const [created] = await db
      .insert(helpdeskTickets)
      .values({
        ticketNumber: nextTicketNumber(await countHelpdeskTickets()),
        employeeId: employee.id,
        categoryId: parsed.data.categoryId,
        slaPolicyId: sla?.id ?? null,
        subject: parsed.data.subject,
        description: parsed.data.description,
        priority: parsed.data.priority,
        isConfidential: parsed.data.isConfidential,
        responseDueAt: sla ? addHours(now, sla.responseHours) : null,
        resolutionDueAt: sla ? addHours(now, sla.resolutionHours) : null,
      })
      .returning({ id: helpdeskTickets.id });
    if (file instanceof File && file.size > 0) {
      const bytes = Buffer.from(await file.arrayBuffer());
      const storageKey = await saveHelpdeskFile({
        ownerId: created.id,
        fileName: file.name,
        bytes,
      });
      await db.insert(helpdeskAttachments).values({
        ticketId: created.id,
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        storageKey,
        uploadedBy: actor.id,
      });
    }
    await writeAuditLog({
      actorId: actor.id,
      action: "helpdesk.ticket_created",
      entityType: "helpdesk_ticket",
      entityId: created.id,
    });
    const { safeDispatchWorkflowTrigger } = await import("@/services/automation/engine");
    await safeDispatchWorkflowTrigger({
      trigger: "ticket.created",
      entityType: "helpdesk_ticket",
      entityId: created.id,
      payload: {
        employeeId: employee.id,
        userId: actor.id,
        status: "OPEN",
        priority: parsed.data.priority,
      },
      actorUserId: actor.id,
    });
    revalidateHelpdesk(created.id);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create ticket.");
  }
}

export async function updateTicketAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requirePermission("helpdesk.manage");
    const parsed = ticketUpdateSchema.safeParse({
      ticketId: formData.get("ticketId"),
      status: formData.get("status"),
      assigneeEmployeeId: formData.get("assigneeEmployeeId") ?? "",
      priority: formData.get("priority"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid ticket update.");
    }
    const ticket = await getHelpdeskTicket(parsed.data.ticketId);
    if (!ticket || !(await canAccessTicket(actor, ticket))) {
      return fail("You cannot update this ticket.");
    }
    const sla = await getSlaPolicyByPriority(parsed.data.priority);
    await db
      .update(helpdeskTickets)
      .set({
        status: parsed.data.status,
        assigneeEmployeeId: parsed.data.assigneeEmployeeId,
        priority: parsed.data.priority,
        slaPolicyId: sla?.id ?? ticket.slaPolicyId,
        firstRespondedAt: ticket.firstRespondedAt ?? new Date(),
        resolvedAt:
          parsed.data.status === "RESOLVED" || parsed.data.status === "CLOSED"
            ? ticket.resolvedAt ?? new Date()
            : ticket.resolvedAt,
        updatedAt: new Date(),
      })
      .where(eq(helpdeskTickets.id, ticket.id));
    if (parsed.data.assigneeEmployeeId) {
      const assignee = await getEmployeeRecord(parsed.data.assigneeEmployeeId);
      if (assignee?.userId) {
        await writeNotification({
          userId: assignee.userId,
          type: "helpdesk.assigned",
          title: "Helpdesk ticket assigned",
          message: ticket.subject,
          entityType: "helpdesk_ticket",
          entityId: ticket.id,
          dedupeKey: notificationDedupeKey("helpdesk.assigned", ticket.id, assignee.userId),
        });
      }
    }
    revalidateHelpdesk(ticket.id);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update ticket.");
  }
}

export async function addTicketCommentAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAnyPermission([
      "helpdesk.read_self",
      "helpdesk.manage",
      "helpdesk.confidential",
    ]);
    const parsed = ticketCommentSchema.safeParse({
      ticketId: formData.get("ticketId"),
      body: formData.get("body"),
      isInternal: formData.get("isInternal") === "on",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid comment.");
    }
    const ticket = await getHelpdeskTicket(parsed.data.ticketId);
    if (!ticket || !(await canAccessTicket(actor, ticket))) {
      return fail("You cannot comment on this ticket.");
    }
    if (parsed.data.isInternal && !hasPermission(actor, "helpdesk.manage")) {
      return fail("Internal notes are limited to HR.");
    }
    const employee = await getEmployeeByUserId(actor.id);
    await db.insert(helpdeskComments).values({
      ticketId: ticket.id,
      authorEmployeeId: employee?.id ?? null,
      body: parsed.data.body,
      isInternal: parsed.data.isInternal,
    });
    if (!ticket.firstRespondedAt && hasPermission(actor, "helpdesk.manage")) {
      await db
        .update(helpdeskTickets)
        .set({ firstRespondedAt: new Date(), updatedAt: new Date() })
        .where(eq(helpdeskTickets.id, ticket.id));
    }
    const owner = await getEmployeeRecord(ticket.employeeId);
    if (owner?.userId && owner.userId !== actor.id && !parsed.data.isInternal) {
      await writeNotification({
        userId: owner.userId,
        type: "helpdesk.commented",
        title: "Helpdesk ticket updated",
        message: ticket.subject,
        entityType: "helpdesk_ticket",
        entityId: ticket.id,
        dedupeKey: notificationDedupeKey("helpdesk.commented", ticket.id, String(Date.now())),
      });
    }
    revalidateHelpdesk(ticket.id);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to add comment.");
  }
}

export async function rateTicketAction(
  ticketId: string,
  rating: number,
): Promise<ActionResult> {
  try {
    const actor = await requirePermission("helpdesk.read_self");
    const ticket = await getHelpdeskTicket(ticketId);
    const employee = await getEmployeeByUserId(actor.id);
    if (!ticket || ticket.employeeId !== employee?.id) {
      return fail("You can rate only your own ticket.");
    }
    if (ticket.status !== "RESOLVED" && ticket.status !== "CLOSED") {
      return fail("Rate the ticket after it is resolved.");
    }
    if (rating < 1 || rating > 5) {
      return fail("Choose a rating from 1 to 5.");
    }
    await db
      .update(helpdeskTickets)
      .set({ satisfactionRating: rating, updatedAt: new Date() })
      .where(eq(helpdeskTickets.id, ticketId));
    revalidateHelpdesk(ticketId);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to rate ticket.");
  }
}

export async function escalateOverdueTicketsAction(): Promise<ActionResult<{ count: number }>> {
  try {
    const actor = await requirePermission("helpdesk.manage");
    const overdue = await listOverdueHelpdeskTickets();
    const visible = hasPermission(actor, "helpdesk.confidential")
      ? overdue
      : overdue.filter((ticket) => !ticket.isConfidential);
    for (const ticket of visible) {
      await db
        .update(helpdeskTickets)
        .set({ status: "ESCALATED", updatedAt: new Date() })
        .where(eq(helpdeskTickets.id, ticket.id));
    }
    revalidateHelpdesk();
    return ok({ count: visible.length });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to escalate tickets.");
  }
}

export async function publishKnowledgeArticleAction(articleId: string): Promise<ActionResult> {
  try {
    await requirePermission("knowledge.manage");
    const article = await getKnowledgeArticle(articleId);
    if (!article) {
      return fail("Article not found.");
    }
    await db
      .update(knowledgeArticles)
      .set({ status: "PUBLISHED", updatedAt: new Date() })
      .where(eq(knowledgeArticles.id, articleId));
    revalidateHelpdesk();
    revalidatePath(`/helpdesk/knowledge/${articleId}`);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to publish article.");
  }
}

export async function createKnowledgeArticleAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("knowledge.manage");
    const parsed = knowledgeWriteSchema.safeParse({
      title: formData.get("title"),
      body: formData.get("body"),
      category: formData.get("category"),
      isFaq: formData.get("isFaq") === "on",
      status: formData.get("status") ?? "PUBLISHED",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid article.");
    }
    const [created] = await db
      .insert(knowledgeArticles)
      .values({ ...parsed.data, createdByUserId: actor.id })
      .returning({ id: knowledgeArticles.id });
    revalidateHelpdesk();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to save article.");
  }
}
