"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { applicationEvents, candidateApplications, candidates } from "@/db/schema";
import { getEmployeeByUserId } from "@/db/queries/employees";
import {
  getApplication,
  getCandidate,
  getCandidateByEmail,
  getPosting,
} from "@/db/queries/hiring";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import {
  isAllowedDocumentMime,
  MAX_DOCUMENT_BYTES,
  saveHiringFile,
} from "@/lib/document-storage";
import {
  canAdvanceApplicationStage,
  type ApplicationStage,
} from "@/lib/hiring-constants";
import { requireAnyPermission, requirePermission } from "@/lib/permissions";
import { organizationEffectiveDate } from "@/services/employees/history";
import {
  applicationStageSchema,
  candidateWriteSchema,
} from "@/lib/validators/hiring";

function revalidateHiring(candidateId?: string) {
  revalidatePath("/hiring/candidates");
  revalidatePath("/hiring/interviews");
  revalidatePath("/hiring/offers");
  if (candidateId) {
    revalidatePath(`/hiring/candidates/${candidateId}`);
  }
}

async function readOptionalHiringFile(formData: FormData, field: string, ownerId: string) {
  const file = formData.get(field);
  if (!(file instanceof File) || file.size === 0) {
    return null;
  }
  if (file.size > MAX_DOCUMENT_BYTES) {
    throw new Error("File must be 10 MB or smaller.");
  }
  if (!isAllowedDocumentMime(file.type)) {
    throw new Error("Upload a PDF or image file.");
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const storageKey = await saveHiringFile({
    ownerId,
    fileName: file.name,
    bytes,
  });
  return { storageKey, fileName: file.name, mimeType: file.type };
}

export async function createCandidateAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("hiring.manage");
    const parsed = candidateWriteSchema.safeParse({
      firstName: formData.get("firstName"),
      lastName: formData.get("lastName"),
      email: formData.get("email"),
      phone: formData.get("phone") ?? "",
      source: formData.get("source") ?? "",
      notes: formData.get("notes") ?? "",
      postingId: formData.get("postingId") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid candidate.");
    }

    const existing = await getCandidateByEmail(parsed.data.email);
    if (existing) {
      return fail("A candidate with that email already exists.");
    }

    const [created] = await db
      .insert(candidates)
      .values({
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        email: parsed.data.email,
        phone: parsed.data.phone,
        source: parsed.data.source,
        notes: parsed.data.notes,
      })
      .returning({ id: candidates.id });

    const resume = await readOptionalHiringFile(formData, "resume", created.id);
    if (resume) {
      await db
        .update(candidates)
        .set({
          resumeStorageKey: resume.storageKey,
          resumeFileName: resume.fileName,
          resumeMimeType: resume.mimeType,
          updatedAt: new Date(),
        })
        .where(eq(candidates.id, created.id));
    }

    if (parsed.data.postingId) {
      const posting = await getPosting(parsed.data.postingId);
      if (!posting || posting.status !== "OPEN") {
        return fail("Choose an open posting.");
      }
      const appliedOn = await organizationEffectiveDate();
      const [application] = await db
        .insert(candidateApplications)
        .values({
          candidateId: created.id,
          postingId: posting.id,
          stage: "APPLIED",
          appliedOn,
        })
        .returning({ id: candidateApplications.id });
      await db.insert(applicationEvents).values({
        applicationId: application.id,
        toStage: "APPLIED",
        notes: "Application created",
        actorId: actor.id,
      });
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "hiring.candidate_created",
      entityType: "candidate",
      entityId: created.id,
    });
    revalidateHiring(created.id);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create candidate.");
  }
}

export async function applyCandidateToPostingAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("hiring.manage");
    const candidateId = String(formData.get("candidateId") ?? "");
    const postingId = String(formData.get("postingId") ?? "");
    const candidate = await getCandidate(candidateId);
    const posting = await getPosting(postingId);
    if (!candidate) {
      return fail("Candidate not found.");
    }
    if (!posting || posting.status !== "OPEN") {
      return fail("Choose an open posting.");
    }

    const appliedOn = await organizationEffectiveDate();
    const [application] = await db
      .insert(candidateApplications)
      .values({
        candidateId,
        postingId,
        stage: "APPLIED",
        appliedOn,
      })
      .returning({ id: candidateApplications.id });
    await db.insert(applicationEvents).values({
      applicationId: application.id,
      toStage: "APPLIED",
      notes: "Application created",
      actorId: actor.id,
    });
    revalidateHiring(candidateId);
    return ok({ id: application.id });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to add the candidate to that posting.",
    );
  }
}

export async function advanceApplicationStageAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAnyPermission(["hiring.manage", "hiring.interview"]);
    const parsed = applicationStageSchema.safeParse({
      applicationId: formData.get("applicationId"),
      stage: formData.get("stage"),
      notes: formData.get("notes") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid pipeline stage.");
    }
    if (parsed.data.stage === "HIRED") {
      return fail("Hire the candidate from an accepted offer.");
    }

    const application = await getApplication(parsed.data.applicationId);
    if (!application) {
      return fail("Application not found.");
    }
    if (
      !canAdvanceApplicationStage(
        application.stage as ApplicationStage,
        parsed.data.stage,
      )
    ) {
      return fail("That pipeline move is not allowed.");
    }

    if (actor.permissions.includes("hiring.manage") === false) {
      const viewer = await getEmployeeByUserId(actor.id);
      if (!viewer) {
        return fail("No employee profile is linked to this account.");
      }
    }

    await db
      .update(candidateApplications)
      .set({
        stage: parsed.data.stage,
        notes: parsed.data.notes ?? application.notes,
        updatedAt: new Date(),
      })
      .where(eq(candidateApplications.id, application.id));
    await db.insert(applicationEvents).values({
      applicationId: application.id,
      fromStage: application.stage,
      toStage: parsed.data.stage,
      notes: parsed.data.notes,
      actorId: actor.id,
    });
    revalidateHiring(application.candidateId);
    return ok({ id: application.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update the pipeline.");
  }
}
