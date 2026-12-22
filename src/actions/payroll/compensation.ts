"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  compensationComponents,
  compensationStructures,
  employeeCompensations,
} from "@/db/schema";
import { getActiveCompensation, getCompensationStructure } from "@/db/queries/payroll";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { requirePermission } from "@/lib/permissions";
import {
  compensationAssignSchema,
  componentWriteSchema,
  structureWriteSchema,
} from "@/lib/validators/payroll";

function revalidateCompensation() {
  revalidatePath("/payroll/compensation");
  revalidatePath("/payroll/my-compensation");
}

export async function createCompensationStructureAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("compensation.manage");
    const parsed = structureWriteSchema.safeParse({
      name: formData.get("name"),
      description: formData.get("description") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid structure.");
    }
    const [created] = await db
      .insert(compensationStructures)
      .values(parsed.data)
      .returning({ id: compensationStructures.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "compensation.structure_created",
      entityType: "compensation_structure",
      entityId: created.id,
    });
    revalidateCompensation();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create structure.");
  }
}

export async function createCompensationComponentAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("compensation.manage");
    const parsed = componentWriteSchema.safeParse({
      structureId: formData.get("structureId"),
      code: formData.get("code"),
      name: formData.get("name"),
      kind: formData.get("kind"),
      calcType: formData.get("calcType"),
      amount: formData.get("amount") ?? "",
      percent: formData.get("percent") ?? "",
      baseComponentCode: formData.get("baseComponentCode") ?? "",
      sortOrder: formData.get("sortOrder") ?? 1,
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid component.");
    }
    const structure = await getCompensationStructure(parsed.data.structureId);
    if (!structure) {
      return fail("Compensation structure not found.");
    }
    const [created] = await db
      .insert(compensationComponents)
      .values({
        structureId: parsed.data.structureId,
        code: parsed.data.code,
        name: parsed.data.name,
        kind: parsed.data.kind,
        calcType: parsed.data.calcType,
        amount: parsed.data.amount,
        percent: parsed.data.percent,
        baseComponentCode: parsed.data.baseComponentCode,
        sortOrder: parsed.data.sortOrder,
      })
      .returning({ id: compensationComponents.id });
    await writeAuditLog({
      actorId: actor.id,
      action: "compensation.component_created",
      entityType: "compensation_component",
      entityId: created.id,
    });
    revalidateCompensation();
    revalidatePath(`/payroll/compensation/${parsed.data.structureId}`);
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to add component.");
  }
}

export async function assignCompensationAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("compensation.manage");
    const parsed = compensationAssignSchema.safeParse({
      employeeId: formData.get("employeeId"),
      structureId: formData.get("structureId"),
      annualCtc: formData.get("annualCtc"),
      monthlyGross: formData.get("monthlyGross"),
      effectiveFrom: formData.get("effectiveFrom"),
      notes: formData.get("notes") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid compensation.");
    }
    const structure = await getCompensationStructure(parsed.data.structureId);
    if (!structure || !structure.isActive) {
      return fail("Choose an active compensation structure.");
    }

    const current = await getActiveCompensation(parsed.data.employeeId);
    if (current) {
      await db
        .update(employeeCompensations)
        .set({
          status: "SUPERSEDED",
          effectiveTo: parsed.data.effectiveFrom,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(employeeCompensations.id, current.id),
            eq(employeeCompensations.status, "ACTIVE"),
          ),
        );
    }

    const [created] = await db
      .insert(employeeCompensations)
      .values({
        ...parsed.data,
        status: "ACTIVE",
        createdByUserId: actor.id,
      })
      .returning({ id: employeeCompensations.id });

    await writeAuditLog({
      actorId: actor.id,
      action: "compensation.assigned",
      entityType: "employee_compensation",
      entityId: created.id,
      afterData: parsed.data,
    });
    revalidateCompensation();
    return ok({ id: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to assign compensation.");
  }
}
