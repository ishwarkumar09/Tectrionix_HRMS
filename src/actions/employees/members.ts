"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { employees, roleDefinitions, user, userRoles } from "@/db/schema";
import { getEmployeeRecord } from "@/db/queries/employees";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { employeeDisplayName } from "@/lib/hrms-constants";
import { requirePermission } from "@/lib/permissions";
import { assertManagerAssignment } from "@/services/employees/create";
import { deleteMemberAccount } from "@/services/employees/delete";
import { applyEmploymentStatusChange } from "@/services/employees/status";

export async function updateMemberAction(
  employeeId: string,
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const current = await getEmployeeRecord(employeeId);
    if (!current) {
      return fail("Member not found.");
    }

    const firstName = String(formData.get("firstName") ?? "").trim();
    const lastName = String(formData.get("lastName") ?? "").trim();
    const workEmail = String(formData.get("workEmail") ?? "").trim().toLowerCase();
    const managerIdRaw = String(formData.get("managerId") ?? "").trim();
    const managerId = managerIdRaw.length === 0 ? null : managerIdRaw;

    if (!firstName || !lastName || !workEmail) {
      return fail("First name, last name, and work email are required.");
    }

    const managerError = await assertManagerAssignment(employeeId, managerId);
    if (managerError) {
      return fail(managerError);
    }

    await db.transaction(async (tx) => {
      if (workEmail !== current.workEmail) {
        const [existingUser] = await tx
          .select({ id: user.id })
          .from(user)
          .where(eq(user.email, workEmail))
          .limit(1);
        if (existingUser && existingUser.id !== current.userId) {
          throw new Error("An account with that work email already exists.");
        }
      }

      await tx
        .update(employees)
        .set({
          firstName,
          lastName,
          workEmail,
          managerId,
          updatedAt: new Date(),
        })
        .where(eq(employees.id, employeeId));

      await tx
        .update(user)
        .set({
          name: employeeDisplayName({ firstName, lastName }),
          email: workEmail,
          updatedAt: new Date(),
        })
        .where(eq(user.id, current.userId));
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "employee.updated",
      entityType: "employee",
      entityId: employeeId,
      beforeData: {
        firstName: current.firstName,
        lastName: current.lastName,
        workEmail: current.workEmail,
        managerId: current.managerId,
      },
      afterData: { firstName, lastName, workEmail, managerId },
    });

    revalidatePath("/members");
    revalidatePath("/teams");
    return ok({ id: employeeId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update member.");
  }
}

function revalidateMembers() {
  revalidatePath("/members");
  revalidatePath("/teams");
}

export async function setMemberStatusAction(
  employeeId: string,
  status: "ACTIVE" | "INACTIVE",
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const current = await getEmployeeRecord(employeeId);
    if (!current) {
      return fail("Member not found.");
    }
    if (current.userId === actor.id) {
      return fail("You cannot deactivate your own account.");
    }
    if (status === "INACTIVE") {
      const adminRoles = await db
        .select({ key: roleDefinitions.key })
        .from(userRoles)
        .innerJoin(roleDefinitions, eq(userRoles.roleId, roleDefinitions.id))
        .where(eq(userRoles.userId, current.userId));
      if (adminRoles.some((role) => role.key === "SUPER_ADMIN" || role.key === "ADMIN")) {
        const activeAdmins = await db
          .select({ userId: userRoles.userId })
          .from(userRoles)
          .innerJoin(roleDefinitions, eq(userRoles.roleId, roleDefinitions.id))
          .innerJoin(user, eq(user.id, userRoles.userId))
          .where(inArray(roleDefinitions.key, ["SUPER_ADMIN", "ADMIN"]));
        const uniqueActiveAdmins = new Set(
          activeAdmins
            .filter((row) => row.userId)
            .map((row) => row.userId),
        );
        const activeAdminUsers = await db
          .select({ id: user.id, status: user.status })
          .from(user)
          .where(inArray(user.id, [...uniqueActiveAdmins]));
        const remaining = activeAdminUsers.filter(
          (row) => row.status === "ACTIVE" && row.id !== current.userId,
        );
        if (remaining.length === 0) {
          return fail("The last administrator account cannot be deactivated.");
        }
      }
    }

    await applyEmploymentStatusChange({
      actorId: actor.id,
      employeeId,
      status,
      notes: status === "INACTIVE" ? "Deactivated from Members." : "Reactivated from Members.",
    });
    revalidateMembers();
    return ok({ id: employeeId });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to update member status.",
    );
  }
}

export async function deleteMemberAction(
  employeeId: string,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    await deleteMemberAccount({
      actorId: actor.id,
      employeeId,
    });
    revalidateMembers();
    return ok({ id: employeeId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to delete member.");
  }
}
