"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { employeeDocuments } from "@/db/schema";
import { getEmployeeDocument } from "@/db/queries/employee-profile";
import { getEmployeeByUserId, getEmployeeRecord, listManagerLinks } from "@/db/queries/employees";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import {
  isAllowedDocumentMime,
  MAX_DOCUMENT_BYTES,
  savePrivateDocument,
} from "@/lib/document-storage";
import { canViewEmployee } from "@/lib/employee-access";
import {
  canManageEmployeeDocuments,
  canReadEmployeeDocuments,
} from "@/lib/employee-field-access";
import { getCurrentUser } from "@/lib/session";
import { documentUploadSchema } from "@/lib/validators/employee-profile";

export async function uploadEmployeeDocumentAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await getCurrentUser();
    if (!actor) {
      return fail("You must be signed in to continue.");
    }

    const parsed = documentUploadSchema.safeParse({
      employeeId: formData.get("employeeId"),
      category: formData.get("category"),
      title: formData.get("title"),
      expiresOn: formData.get("expiresOn") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid document.");
    }

    const employee = await getEmployeeRecord(parsed.data.employeeId);
    if (!employee) {
      return fail("Employee not found.");
    }

    const viewer = await getEmployeeByUserId(actor.id);
    const links = await listManagerLinks();
    const canView = canViewEmployee(
      actor,
      employee.id,
      viewer?.id ?? null,
      links,
    );
    const canUpload =
      canManageEmployeeDocuments(actor) ||
      (viewer?.id === employee.id && canReadEmployeeDocuments(actor, employee.id, viewer.id, canView));
    if (!canUpload) {
      return fail("You do not have permission to upload this document.");
    }

    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return fail("Choose a file to upload.");
    }
    if (file.size > MAX_DOCUMENT_BYTES) {
      return fail("Documents must be 10 MB or smaller.");
    }
    if (!isAllowedDocumentMime(file.type)) {
      return fail("Upload a PDF, JPEG, PNG, or WebP file.");
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const storageKey = await savePrivateDocument({
      employeeId: employee.id,
      fileName: file.name,
      bytes,
    });

    const [created] = await db
      .insert(employeeDocuments)
      .values({
        employeeId: employee.id,
        category: parsed.data.category,
        title: parsed.data.title,
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        storageKey,
        expiresOn: parsed.data.expiresOn,
        uploadedBy: actor.id,
      })
      .returning({ id: employeeDocuments.id });

    await writeAuditLog({
      actorId: actor.id,
      action: "employee.document_uploaded",
      entityType: "employee_document",
      entityId: created.id,
      afterData: {
        employeeId: employee.id,
        category: parsed.data.category,
        title: parsed.data.title,
      },
    });

    revalidatePath(`/people/employees/${employee.id}`);
    return ok({ id: created.id });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to upload document.",
    );
  }
}

export async function archiveEmployeeDocumentAction(
  documentId: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await getCurrentUser();
    if (!actor) {
      return fail("You must be signed in to continue.");
    }
    if (!canManageEmployeeDocuments(actor)) {
      return fail("You do not have permission to archive documents.");
    }

    const document = await getEmployeeDocument(documentId);
    if (!document) {
      return fail("Document not found.");
    }

    await db
      .update(employeeDocuments)
      .set({ isArchived: true, updatedAt: new Date() })
      .where(eq(employeeDocuments.id, documentId));

    await writeAuditLog({
      actorId: actor.id,
      action: "employee.document_archived",
      entityType: "employee_document",
      entityId: documentId,
    });

    revalidatePath(`/people/employees/${document.employeeId}`);
    return ok({ id: documentId });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to archive document.",
    );
  }
}
