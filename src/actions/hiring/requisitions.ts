"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { jobPostings, jobRequisitions } from "@/db/schema";
import { getPosting, getRequisition } from "@/db/queries/hiring";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { requirePermission } from "@/lib/permissions";
import {
  postingStatusSchema,
  postingWriteSchema,
  requisitionStatusSchema,
  requisitionWriteSchema,
} from "@/lib/validators/hiring";

function revalidateHiring() {
  revalidatePath("/hiring/requisitions");
  revalidatePath("/hiring/postings");
  revalidatePath("/hiring/candidates");
}

export async function createRequisitionAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("hiring.manage");
    const parsed = requisitionWriteSchema.safeParse({
      title: formData.get("title"),
      departmentId: formData.get("departmentId") ?? "",
      designationId: formData.get("designationId") ?? "",
      openings: formData.get("openings") ?? 1,
      employmentType: formData.get("employmentType"),
      workLocation: formData.get("workLocation"),
      reason: formData.get("reason") ?? "",
      hiringManagerId: formData.get("hiringManagerId") ?? "",
      notes: formData.get("notes") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid requisition.");
    }

    const [created] = await db
      .insert(jobRequisitions)
      .values({
        ...parsed.data,
        status: "PENDING",
        requestedByEmployeeId: null,
      })
      .returning({ id: jobRequisitions.id });

    await writeAuditLog({
      actorId: actor.id,
      action: "hiring.requisition_created",
      entityType: "job_requisition",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateHiring();
    revalidatePath(`/hiring/requisitions/${created.id}`);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create requisition.");
  }
}

export async function updateRequisitionStatusAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("hiring.manage");
    const parsed = requisitionStatusSchema.safeParse({
      requisitionId: formData.get("requisitionId"),
      status: formData.get("status"),
      notes: formData.get("notes") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid requisition status.");
    }

    const current = await getRequisition(parsed.data.requisitionId);
    if (!current) {
      return fail("Requisition not found.");
    }

    await db
      .update(jobRequisitions)
      .set({
        status: parsed.data.status,
        notes: parsed.data.notes ?? current.notes,
        updatedAt: new Date(),
      })
      .where(eq(jobRequisitions.id, current.id));

    await writeAuditLog({
      actorId: actor.id,
      action: "hiring.requisition_status",
      entityType: "job_requisition",
      entityId: current.id,
      beforeData: { status: current.status },
      afterData: { status: parsed.data.status },
    });
    revalidateHiring();
    revalidatePath(`/hiring/requisitions/${current.id}`);
    return ok({ id: current.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update requisition.");
  }
}

export async function createPostingAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("hiring.manage");
    const parsed = postingWriteSchema.safeParse({
      requisitionId: formData.get("requisitionId"),
      title: formData.get("title"),
      description: formData.get("description"),
      closesOn: formData.get("closesOn") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid posting.");
    }

    const requisition = await getRequisition(parsed.data.requisitionId);
    if (!requisition) {
      return fail("Requisition not found.");
    }
    if (requisition.status !== "APPROVED") {
      return fail("Approve the requisition before publishing a posting.");
    }

    const [created] = await db
      .insert(jobPostings)
      .values({
        requisitionId: parsed.data.requisitionId,
        title: parsed.data.title,
        description: parsed.data.description,
        closesOn: parsed.data.closesOn,
        status: "DRAFT",
      })
      .returning({ id: jobPostings.id });

    await writeAuditLog({
      actorId: actor.id,
      action: "hiring.posting_created",
      entityType: "job_posting",
      entityId: created.id,
    });
    revalidateHiring();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create posting.");
  }
}

export async function updatePostingStatusAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("hiring.manage");
    const parsed = postingStatusSchema.safeParse({
      postingId: formData.get("postingId"),
      status: formData.get("status"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid posting status.");
    }

    const current = await getPosting(parsed.data.postingId);
    if (!current) {
      return fail("Posting not found.");
    }

    await db
      .update(jobPostings)
      .set({
        status: parsed.data.status,
        publishedAt:
          parsed.data.status === "OPEN" ? current.publishedAt ?? new Date() : current.publishedAt,
        updatedAt: new Date(),
      })
      .where(eq(jobPostings.id, current.id));

    await writeAuditLog({
      actorId: actor.id,
      action: "hiring.posting_status",
      entityType: "job_posting",
      entityId: current.id,
      afterData: { status: parsed.data.status },
    });
    revalidateHiring();
    return ok({ id: current.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update posting.");
  }
}
