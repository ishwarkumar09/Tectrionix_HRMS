"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { departments } from "@/db/schema";
import { getDepartmentById } from "@/db/queries/departments";
import { getEmployeeRecord } from "@/db/queries/employees";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { requirePermission } from "@/lib/permissions";
import { departmentWriteSchema } from "@/lib/validators/employees";

function revalidatePeople() {
  revalidatePath("/people/departments");
  revalidatePath("/people/employees");
  revalidatePath("/people/org-chart");
}

export async function createDepartmentAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const parsed = departmentWriteSchema.safeParse({
      name: formData.get("name"),
      description: formData.get("description") ?? "",
      headEmployeeId: formData.get("headEmployeeId") ?? "",
      parentDepartmentId: formData.get("parentDepartmentId") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid department.");
    }

    if (parsed.data.headEmployeeId) {
      const head = await getEmployeeRecord(parsed.data.headEmployeeId);
      if (!head) {
        return fail("Choose a valid department head.");
      }
    }
    if (parsed.data.parentDepartmentId) {
      const parent = await getDepartmentById(parsed.data.parentDepartmentId);
      if (!parent) {
        return fail("Choose a valid parent department.");
      }
    }

    const [created] = await db
      .insert(departments)
      .values({
        name: parsed.data.name,
        description: parsed.data.description,
        headEmployeeId: parsed.data.headEmployeeId,
        parentDepartmentId: parsed.data.parentDepartmentId,
      })
      .returning({ id: departments.id });

    await writeAuditLog({
      actorId: actor.id,
      action: "department.created",
      entityType: "department",
      entityId: created.id,
      afterData: parsed.data,
    });

    revalidatePeople();
    return ok({ id: created.id });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to create department.";
    return fail(
      message.includes("departments_name_uidx")
        ? "A department with that name already exists."
        : message,
    );
  }
}

export async function updateDepartmentAction(
  departmentId: string,
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const current = await getDepartmentById(departmentId);
    if (!current) {
      return fail("Department not found.");
    }

    const parsed = departmentWriteSchema.safeParse({
      name: formData.get("name"),
      description: formData.get("description") ?? "",
      headEmployeeId: formData.get("headEmployeeId") ?? "",
      parentDepartmentId: formData.get("parentDepartmentId") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid department.");
    }

    if (parsed.data.headEmployeeId) {
      const head = await getEmployeeRecord(parsed.data.headEmployeeId);
      if (!head) {
        return fail("Choose a valid department head.");
      }
    }
    if (parsed.data.parentDepartmentId === departmentId) {
      return fail("A department cannot be its own parent.");
    }
    if (parsed.data.parentDepartmentId) {
      const parent = await getDepartmentById(parsed.data.parentDepartmentId);
      if (!parent) {
        return fail("Choose a valid parent department.");
      }
    }

    await db
      .update(departments)
      .set({
        name: parsed.data.name,
        description: parsed.data.description,
        headEmployeeId: parsed.data.headEmployeeId,
        parentDepartmentId: parsed.data.parentDepartmentId,
        updatedAt: new Date(),
      })
      .where(eq(departments.id, departmentId));

    await writeAuditLog({
      actorId: actor.id,
      action: "department.updated",
      entityType: "department",
      entityId: departmentId,
      beforeData: current,
      afterData: parsed.data,
    });

    revalidatePeople();
    return ok({ id: departmentId });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to update department.";
    return fail(
      message.includes("departments_name_uidx")
        ? "A department with that name already exists."
        : message,
    );
  }
}

export async function setDepartmentActiveAction(
  departmentId: string,
  isActive: boolean,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const current = await getDepartmentById(departmentId);
    if (!current) {
      return fail("Department not found.");
    }

    await db
      .update(departments)
      .set({
        isActive,
        updatedAt: new Date(),
      })
      .where(eq(departments.id, departmentId));

    await writeAuditLog({
      actorId: actor.id,
      action: isActive ? "department.activated" : "department.deactivated",
      entityType: "department",
      entityId: departmentId,
      beforeData: { isActive: current.isActive },
      afterData: { isActive },
    });

    revalidatePeople();
    return ok({ id: departmentId });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to update department.",
    );
  }
}
