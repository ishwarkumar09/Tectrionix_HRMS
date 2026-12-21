"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { designations } from "@/db/schema";
import { getDepartmentById } from "@/db/queries/departments";
import { getDesignationById } from "@/db/queries/designations";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { requirePermission } from "@/lib/permissions";
import { designationWriteSchema } from "@/lib/validators/employees";

function revalidatePeople() {
  revalidatePath("/people/designations");
  revalidatePath("/people/employees");
}

export async function createDesignationAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const parsed = designationWriteSchema.safeParse({
      name: formData.get("name"),
      departmentId: formData.get("departmentId") ?? "",
      description: formData.get("description") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid designation.");
    }

    if (parsed.data.departmentId) {
      const department = await getDepartmentById(parsed.data.departmentId);
      if (!department) {
        return fail("Choose a valid department.");
      }
    }

    const [created] = await db
      .insert(designations)
      .values({
        name: parsed.data.name,
        departmentId: parsed.data.departmentId,
        description: parsed.data.description,
      })
      .returning({ id: designations.id });

    await writeAuditLog({
      actorId: actor.id,
      action: "designation.created",
      entityType: "designation",
      entityId: created.id,
      afterData: parsed.data,
    });

    revalidatePeople();
    return ok({ id: created.id });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to create designation.";
    return fail(
      message.includes("designations_name_uidx")
        ? "A designation with that name already exists."
        : message,
    );
  }
}

export async function updateDesignationAction(
  designationId: string,
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const current = await getDesignationById(designationId);
    if (!current) {
      return fail("Designation not found.");
    }

    const parsed = designationWriteSchema.safeParse({
      name: formData.get("name"),
      departmentId: formData.get("departmentId") ?? "",
      description: formData.get("description") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid designation.");
    }

    if (parsed.data.departmentId) {
      const department = await getDepartmentById(parsed.data.departmentId);
      if (!department) {
        return fail("Choose a valid department.");
      }
    }

    await db
      .update(designations)
      .set({
        name: parsed.data.name,
        departmentId: parsed.data.departmentId,
        description: parsed.data.description,
        updatedAt: new Date(),
      })
      .where(eq(designations.id, designationId));

    await writeAuditLog({
      actorId: actor.id,
      action: "designation.updated",
      entityType: "designation",
      entityId: designationId,
      beforeData: current,
      afterData: parsed.data,
    });

    revalidatePeople();
    return ok({ id: designationId });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to update designation.";
    return fail(
      message.includes("designations_name_uidx")
        ? "A designation with that name already exists."
        : message,
    );
  }
}

export async function setDesignationActiveAction(
  designationId: string,
  isActive: boolean,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const current = await getDesignationById(designationId);
    if (!current) {
      return fail("Designation not found.");
    }

    await db
      .update(designations)
      .set({
        isActive,
        updatedAt: new Date(),
      })
      .where(eq(designations.id, designationId));

    await writeAuditLog({
      actorId: actor.id,
      action: isActive ? "designation.activated" : "designation.deactivated",
      entityType: "designation",
      entityId: designationId,
      beforeData: { isActive: current.isActive },
      afterData: { isActive },
    });

    revalidatePeople();
    return ok({ id: designationId });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to update designation.",
    );
  }
}
