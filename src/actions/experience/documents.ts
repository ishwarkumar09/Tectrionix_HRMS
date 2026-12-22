"use server";

import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  companyDocuments,
  companyDocumentVersions,
  documentTemplates,
  generatedDocuments,
} from "@/db/schema";
import { getEmployeeByUserId, getEmployeeDetail, getEmployeeRecord } from "@/db/queries/employees";
import {
  getCompanyDocument,
  getDocumentTemplate,
  getGeneratedDocument,
} from "@/db/queries/experience";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import {
  isAllowedDocumentMime,
  MAX_DOCUMENT_BYTES,
  saveCompanyDocument,
  saveGeneratedDocument,
} from "@/lib/document-storage";
import { recordLocalSignature } from "@/lib/esignature";
import { renderTemplate } from "@/lib/experience-constants";
import { organizationEffectiveDate } from "@/services/employees/history";
import { requirePermission } from "@/lib/permissions";
import { buildSimplePdf } from "@/lib/simple-pdf";
import {
  companyDocumentWriteSchema,
  documentTemplateWriteSchema,
  generateDocumentSchema,
} from "@/lib/validators/experience";

function revalidateDocuments(id?: string) {
  revalidatePath("/documents/company");
  revalidatePath("/documents/templates");
  revalidatePath("/documents/generated");
  revalidatePath("/documents/my-documents");
  if (id) {
    revalidatePath(`/documents/company/${id}`);
    revalidatePath(`/documents/generated/${id}`);
  }
}

async function readUpload(formData: FormData) {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a file to upload." };
  }
  if (file.size > MAX_DOCUMENT_BYTES) {
    return { error: "Documents must be 10 MB or smaller." };
  }
  if (!isAllowedDocumentMime(file.type)) {
    return { error: "Documents must be PDF, JPEG, PNG, or WebP." };
  }
  return {
    file,
    bytes: Buffer.from(await file.arrayBuffer()),
  };
}

export async function createCompanyDocumentAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("documents.company_manage");
    const parsed = companyDocumentWriteSchema.safeParse({
      title: formData.get("title"),
      categoryId: formData.get("categoryId") ?? "",
      visibility: formData.get("visibility") ?? "ORGANIZATION",
      expiresOn: formData.get("expiresOn") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid document.");
    }
    const upload = await readUpload(formData);
    if ("error" in upload) {
      return fail(upload.error ?? "Choose a file to upload.");
    }
    const [created] = await db
      .insert(companyDocuments)
      .values({ ...parsed.data, createdByUserId: actor.id })
      .returning({ id: companyDocuments.id });
    const storageKey = await saveCompanyDocument({
      ownerId: created.id,
      fileName: upload.file.name,
      bytes: upload.bytes,
    });
    await db.insert(companyDocumentVersions).values({
      documentId: created.id,
      version: 1,
      fileName: upload.file.name,
      mimeType: upload.file.type,
      sizeBytes: upload.file.size,
      storageKey,
      uploadedBy: actor.id,
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "documents.company_created",
      entityType: "company_document",
      entityId: created.id,
    });
    revalidateDocuments(created.id);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to save document.");
  }
}

export async function addCompanyDocumentVersionAction(
  formData: FormData,
): Promise<ActionResult> {
  try {
    const actor = await requirePermission("documents.company_manage");
    const documentId = String(formData.get("documentId") ?? "");
    const document = await getCompanyDocument(documentId);
    if (!document) {
      return fail("Document not found.");
    }
    const upload = await readUpload(formData);
    if ("error" in upload) {
      return fail(upload.error ?? "Choose a file to upload.");
    }
    const version = document.currentVersion + 1;
    const storageKey = await saveCompanyDocument({
      ownerId: document.id,
      fileName: upload.file.name,
      bytes: upload.bytes,
    });
    await db.insert(companyDocumentVersions).values({
      documentId: document.id,
      version,
      fileName: upload.file.name,
      mimeType: upload.file.type,
      sizeBytes: upload.file.size,
      storageKey,
      uploadedBy: actor.id,
    });
    await db
      .update(companyDocuments)
      .set({ currentVersion: version, updatedAt: new Date() })
      .where(eq(companyDocuments.id, document.id));
    revalidateDocuments(document.id);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to add version.");
  }
}

export async function createDocumentTemplateAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    await requirePermission("documents.generate");
    const parsed = documentTemplateWriteSchema.safeParse({
      name: formData.get("name"),
      kind: formData.get("kind"),
      body: formData.get("body"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid template.");
    }
    const [created] = await db
      .insert(documentTemplates)
      .values(parsed.data)
      .returning({ id: documentTemplates.id });
    revalidateDocuments();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to save template.");
  }
}

export async function generateDocumentAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("documents.generate");
    const parsed = generateDocumentSchema.safeParse({
      templateId: formData.get("templateId"),
      employeeId: formData.get("employeeId"),
      title: formData.get("title"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid generation request.");
    }
    const template = await getDocumentTemplate(parsed.data.templateId);
    const detail = await getEmployeeDetail(parsed.data.employeeId);
    if (!template || !detail) {
      return fail("Template or employee not found.");
    }
    const today = await organizationEffectiveDate();
    const body = renderTemplate(template.body, {
      firstName: detail.employee.firstName,
      lastName: detail.employee.lastName,
      employeeCode: detail.employee.employeeCode,
      designation: detail.designation?.name ?? "",
      department: detail.department?.name ?? "",
      joiningDate: detail.employee.joiningDate,
      today,
    });
    const pdf = buildSimplePdf(parsed.data.title, body);
    const [created] = await db
      .insert(generatedDocuments)
      .values({
        templateId: template.id,
        employeeId: detail.employee.id,
        title: parsed.data.title,
        body,
        storageKey: `pending-${randomUUID()}`,
        createdByUserId: actor.id,
      })
      .returning({ id: generatedDocuments.id });
    const storageKey = await saveGeneratedDocument({
      ownerId: created.id,
      fileName: `${parsed.data.title.replace(/[^A-Za-z0-9._-]/g, "_")}.pdf`,
      bytes: pdf,
    });
    await db
      .update(generatedDocuments)
      .set({ storageKey, updatedAt: new Date() })
      .where(eq(generatedDocuments.id, created.id));
    await writeAuditLog({
      actorId: actor.id,
      action: "documents.generated",
      entityType: "generated_document",
      entityId: created.id,
    });
    revalidateDocuments(created.id);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to generate document.");
  }
}

export async function submitGeneratedDocumentAction(documentId: string): Promise<ActionResult> {
  try {
    await requirePermission("documents.generate");
    await db
      .update(generatedDocuments)
      .set({ status: "PENDING_APPROVAL", updatedAt: new Date() })
      .where(eq(generatedDocuments.id, documentId));
    revalidateDocuments(documentId);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to submit document.");
  }
}

export async function approveGeneratedDocumentAction(documentId: string): Promise<ActionResult> {
  try {
    await requirePermission("documents.generate");
    await db
      .update(generatedDocuments)
      .set({ status: "APPROVED", updatedAt: new Date() })
      .where(eq(generatedDocuments.id, documentId));
    revalidateDocuments(documentId);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to approve document.");
  }
}

export async function signGeneratedDocumentAction(
  formData: FormData,
): Promise<ActionResult> {
  try {
    const actor = await requirePermission("documents.company_read");
    const documentId = String(formData.get("documentId") ?? "");
    const document = await getGeneratedDocument(documentId);
    const employee = await getEmployeeByUserId(actor.id);
    if (!document || document.employeeId !== employee?.id) {
      return fail("You can sign only documents generated for you.");
    }
    if (document.status !== "APPROVED") {
      return fail("The document must be approved before signing.");
    }
    const signature = recordLocalSignature({
      documentId,
      signerName: String(formData.get("signedName") ?? ""),
    });
    await db
      .update(generatedDocuments)
      .set({
        status: "SIGNED",
        signedName: signature.signedName,
        signedAt: signature.signedAt,
        updatedAt: new Date(),
      })
      .where(eq(generatedDocuments.id, documentId));
    const owner = await getEmployeeRecord(document.employeeId);
    await writeAuditLog({
      actorId: actor.id,
      action: "documents.signed",
      entityType: "generated_document",
      entityId: documentId,
      afterData: { signer: owner?.employeeCode ?? signature.signedName },
    });
    revalidateDocuments(documentId);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to sign document.");
  }
}
