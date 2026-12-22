"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  applicationEvents,
  candidateApplications,
  candidates,
  jobOffers,
} from "@/db/schema";
import { getCandidate, getOffer, getApplication } from "@/db/queries/hiring";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import {
  isAllowedDocumentMime,
  MAX_DOCUMENT_BYTES,
  saveHiringFile,
} from "@/lib/document-storage";
import { addMonths } from "@/lib/hiring-constants";
import { requirePermission } from "@/lib/permissions";
import { employeeWriteSchema } from "@/lib/validators/employees";
import { hireCandidateSchema, offerStatusSchema, offerWriteSchema } from "@/lib/validators/hiring";
import { createEmployeeRecord } from "@/services/employees/create";
import { startOnboardingCase } from "@/services/hiring/onboarding";

function revalidateHiring(candidateId?: string) {
  revalidatePath("/hiring/offers");
  revalidatePath("/hiring/candidates");
  revalidatePath("/people/onboarding");
  revalidatePath("/people/employees");
  if (candidateId) {
    revalidatePath(`/hiring/candidates/${candidateId}`);
  }
}

export async function createOfferAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("hiring.manage");
    const parsed = offerWriteSchema.safeParse({
      applicationId: formData.get("applicationId"),
      jobTitle: formData.get("jobTitle"),
      joiningDate: formData.get("joiningDate"),
      employmentType: formData.get("employmentType"),
      probationMonths: formData.get("probationMonths") ?? 3,
      compensationNote: formData.get("compensationNote") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid offer.");
    }

    const application = await getApplication(parsed.data.applicationId);
    if (!application) {
      return fail("Application not found.");
    }
    if (!["INTERVIEW", "OFFER"].includes(application.stage)) {
      return fail("Create an offer after the interview stage.");
    }

    const [created] = await db
      .insert(jobOffers)
      .values({
        applicationId: application.id,
        candidateId: application.candidateId,
        status: "DRAFT",
        jobTitle: parsed.data.jobTitle,
        joiningDate: parsed.data.joiningDate,
        employmentType: parsed.data.employmentType,
        probationMonths: parsed.data.probationMonths,
        compensationNote: parsed.data.compensationNote,
      })
      .returning({ id: jobOffers.id });

    const file = formData.get("letter");
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_DOCUMENT_BYTES) {
        return fail("File must be 10 MB or smaller.");
      }
      if (!isAllowedDocumentMime(file.type)) {
        return fail("Upload a PDF or image file.");
      }
      const storageKey = await saveHiringFile({
        ownerId: created.id,
        fileName: file.name,
        bytes: Buffer.from(await file.arrayBuffer()),
      });
      await db
        .update(jobOffers)
        .set({
          letterStorageKey: storageKey,
          letterFileName: file.name,
          letterMimeType: file.type,
        })
        .where(eq(jobOffers.id, created.id));
    }

    if (application.stage !== "OFFER") {
      await db
        .update(candidateApplications)
        .set({ stage: "OFFER", updatedAt: new Date() })
        .where(eq(candidateApplications.id, application.id));
      await db.insert(applicationEvents).values({
        applicationId: application.id,
        fromStage: application.stage,
        toStage: "OFFER",
        notes: "Offer created",
        actorId: actor.id,
      });
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "hiring.offer_created",
      entityType: "job_offer",
      entityId: created.id,
    });
    revalidateHiring(application.candidateId);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create offer.");
  }
}

export async function updateOfferStatusAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("hiring.manage");
    const parsed = offerStatusSchema.safeParse({
      offerId: formData.get("offerId"),
      status: formData.get("status"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid offer status.");
    }

    const offer = await getOffer(parsed.data.offerId);
    if (!offer) {
      return fail("Offer not found.");
    }
    if (offer.hiredEmployeeId) {
      return fail("This offer has already been converted to an employee.");
    }

    await db
      .update(jobOffers)
      .set({ status: parsed.data.status, updatedAt: new Date() })
      .where(eq(jobOffers.id, offer.id));

    await writeAuditLog({
      actorId: actor.id,
      action: "hiring.offer_status",
      entityType: "job_offer",
      entityId: offer.id,
      afterData: { status: parsed.data.status },
    });
    revalidateHiring(offer.candidateId);
    return ok({ id: offer.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update offer.");
  }
}

export async function hireCandidateAction(
  formData: FormData,
): Promise<ActionResult<{ id: string; temporaryPassword: string; employeeCode: string }>> {
  try {
    const actor = await requirePermission("hiring.manage");
    const parsed = hireCandidateSchema.safeParse({
      offerId: formData.get("offerId"),
      workEmail: formData.get("workEmail"),
      joiningDate: formData.get("joiningDate"),
      departmentId: formData.get("departmentId") ?? "",
      designationId: formData.get("designationId") ?? "",
      managerId: formData.get("managerId") ?? "",
      employmentType: formData.get("employmentType"),
      workLocation: formData.get("workLocation"),
      probationEndDate: formData.get("probationEndDate") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid hire details.");
    }

    const offer = await getOffer(parsed.data.offerId);
    if (!offer) {
      return fail("Offer not found.");
    }
    if (offer.status !== "ACCEPTED") {
      return fail("Accept the offer before hiring.");
    }
    if (offer.hiredEmployeeId) {
      return fail("This offer has already been converted to an employee.");
    }

    const candidate = await getCandidate(offer.candidateId);
    if (!candidate) {
      return fail("Candidate not found.");
    }
    if (candidate.hiredEmployeeId) {
      return fail("This candidate is already linked to an employee.");
    }

    const probationEndDate =
      parsed.data.probationEndDate ??
      (offer.probationMonths > 0
        ? addMonths(parsed.data.joiningDate, offer.probationMonths)
        : null);

    const employeeInput = employeeWriteSchema.safeParse({
      firstName: candidate.firstName,
      lastName: candidate.lastName,
      workEmail: parsed.data.workEmail,
      phone: candidate.phone ?? "",
      employeeCode: "",
      departmentId: parsed.data.departmentId ?? "",
      designationId: parsed.data.designationId ?? "",
      managerId: parsed.data.managerId ?? "",
      secondaryManagerId: "",
      joiningDate: parsed.data.joiningDate,
      confirmationDate: "",
      probationEndDate: probationEndDate ?? "",
      employmentType: parsed.data.employmentType,
      employmentStatus: "ACTIVE",
      workLocation: parsed.data.workLocation,
      legalEntityId: "",
      officeId: "",
      businessUnitId: "",
      costCenterId: "",
      jobGradeId: "",
      jobLevelId: "",
    });
    if (!employeeInput.success) {
      return fail(employeeInput.error.issues[0]?.message ?? "Invalid employee details.");
    }

    const created = await createEmployeeRecord({
      actorId: actor.id,
      data: employeeInput.data,
      historyNote: "Hired from accepted offer",
    });

    await db
      .update(candidates)
      .set({ hiredEmployeeId: created.id, updatedAt: new Date() })
      .where(eq(candidates.id, candidate.id));
    await db
      .update(jobOffers)
      .set({
        hiredEmployeeId: created.id,
        updatedAt: new Date(),
      })
      .where(eq(jobOffers.id, offer.id));
    await db
      .update(candidateApplications)
      .set({ stage: "HIRED", updatedAt: new Date() })
      .where(eq(candidateApplications.id, offer.applicationId));
    await db.insert(applicationEvents).values({
      applicationId: offer.applicationId,
      fromStage: "OFFER",
      toStage: "HIRED",
      notes: "Candidate hired",
      actorId: actor.id,
    });

    const onboarding = await startOnboardingCase({
      employeeId: created.id,
      candidateId: candidate.id,
      startedOn: parsed.data.joiningDate,
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "hiring.candidate_hired",
      entityType: "employee",
      entityId: created.id,
      afterData: { candidateId: candidate.id, offerId: offer.id, onboardingId: onboarding.id },
    });
    revalidateHiring(candidate.id);
    revalidatePath(`/people/onboarding/${onboarding.id}`);
    revalidatePath(`/people/employees/${created.id}`);
    return ok({
      id: created.id,
      temporaryPassword: created.temporaryPassword,
      employeeCode: created.employeeCode,
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to hire candidate.");
  }
}
