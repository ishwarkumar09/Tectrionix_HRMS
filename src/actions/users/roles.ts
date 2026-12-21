"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { roleDefinitions, userRoles } from "@/db/schema";
import { getEmployeeRecord } from "@/db/queries/employees";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import {
  SYSTEM_ROLES,
  type SystemRole,
} from "@/lib/permission-catalog";
import { hasPermission, requirePermission } from "@/lib/permissions";
import { roleAssignmentSchema } from "@/lib/validators/employees";

const PRIVILEGED_ROLES: SystemRole[] = ["SUPER_ADMIN", "ADMIN"];

export async function updateEmployeeRolesAction(
  formData: FormData,
): Promise<ActionResult<{ userId: string }>> {
  try {
    const actor = await requirePermission("users.update");
    const parsed = roleAssignmentSchema.safeParse({
      employeeId: formData.get("employeeId"),
      roles: formData.getAll("roles").map(String),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid role assignment.");
    }

    const requested = [
      ...new Set(
        parsed.data.roles.filter((role): role is SystemRole =>
          SYSTEM_ROLES.includes(role as SystemRole),
        ),
      ),
    ];
    if (requested.length === 0) {
      return fail("Assign at least one valid role.");
    }

    if (
      requested.some((role) => PRIVILEGED_ROLES.includes(role)) &&
      !hasPermission(actor, "settings.manage")
    ) {
      return fail("Only administrators can assign Admin or Super Admin roles.");
    }

    const employee = await getEmployeeRecord(parsed.data.employeeId);
    if (!employee) {
      return fail("Employee not found.");
    }

    const currentRoles = await db
      .select({
        key: roleDefinitions.key,
      })
      .from(userRoles)
      .innerJoin(roleDefinitions, eq(userRoles.roleId, roleDefinitions.id))
      .where(eq(userRoles.userId, employee.userId));
    const currentKeys = currentRoles.map((role) => role.key);

    if (
      currentKeys.includes("SUPER_ADMIN") &&
      !requested.includes("SUPER_ADMIN")
    ) {
      const superAdminRole = await db
        .select({ id: roleDefinitions.id })
        .from(roleDefinitions)
        .where(eq(roleDefinitions.key, "SUPER_ADMIN"))
        .limit(1);
      const remaining = superAdminRole[0]
        ? await db
            .select({ userId: userRoles.userId })
            .from(userRoles)
            .where(eq(userRoles.roleId, superAdminRole[0].id))
        : [];
      if (remaining.length <= 1) {
        return fail("The last Super Admin role cannot be removed.");
      }
    }

    const roleRows = await db
      .select()
      .from(roleDefinitions)
      .where(inArray(roleDefinitions.key, requested));
    if (roleRows.length !== requested.length) {
      return fail("One or more roles are not available.");
    }

    await db.transaction(async (tx) => {
      await tx.delete(userRoles).where(eq(userRoles.userId, employee.userId));
      await tx.insert(userRoles).values(
        roleRows.map((role) => ({
          userId: employee.userId,
          roleId: role.id,
        })),
      );
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "user.roles_updated",
      entityType: "employee",
      entityId: employee.id,
      beforeData: { roles: currentKeys },
      afterData: { roles: requested },
    });

    revalidatePath(`/people/employees/${employee.id}`);
    return ok({ userId: employee.userId });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to update roles.",
    );
  }
}
