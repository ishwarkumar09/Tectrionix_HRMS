"use server";

import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  account,
  employees,
  roleDefinitions,
  session,
  user,
  userRoles,
} from "@/db/schema";
import {
  getEmployeeByUserId,
  getEmployeeRecord,
  listEmployeeCodes,
  listManagerLinks,
} from "@/db/queries/employees";
import { assignDefaultAttendancePolicy } from "@/lib/assign-attendance-policy";
import { ensureLeaveBalancesForEmployee } from "@/services/leave/balances";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { nextEmployeeCode } from "@/lib/employee-code";
import {
  employeeDisplayName,
  isLoginAllowedStatus,
  type EmploymentStatus,
} from "@/lib/hrms-constants";
import { wouldCreateManagerCycle } from "@/lib/manager-hierarchy";
import { requirePermission } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import { generateTemporaryPassword } from "@/lib/temporary-password";
import {
  employeeSelfUpdateSchema,
  employeeWriteSchema,
} from "@/lib/validators/employees";

function revalidatePeople(employeeId?: string) {
  revalidatePath("/people/employees");
  revalidatePath("/people/org-chart");
  revalidatePath("/people/departments");
  revalidatePath("/people/profile");
  if (employeeId) {
    revalidatePath(`/people/employees/${employeeId}`);
    revalidatePath(`/people/employees/${employeeId}/edit`);
  }
}

function readEmployeeForm(formData: FormData) {
  return employeeWriteSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    workEmail: formData.get("workEmail"),
    phone: formData.get("phone") ?? "",
    employeeCode: formData.get("employeeCode") ?? "",
    departmentId: formData.get("departmentId") ?? "",
    designationId: formData.get("designationId") ?? "",
    managerId: formData.get("managerId") ?? "",
    joiningDate: formData.get("joiningDate"),
    employmentType: formData.get("employmentType"),
    employmentStatus: formData.get("employmentStatus"),
    workLocation: formData.get("workLocation"),
  });
}

async function assertManagerAssignment(
  employeeId: string | null,
  managerId: string | null,
) {
  if (!managerId) {
    return null;
  }

  const manager = await getEmployeeRecord(managerId);
  if (!manager) {
    return "Choose a valid manager.";
  }

  if (employeeId && wouldCreateManagerCycle(employeeId, managerId, await listManagerLinks())) {
    return "That manager assignment would create a reporting cycle.";
  }

  return null;
}

export async function createEmployeeAction(
  formData: FormData,
): Promise<ActionResult<{ id: string; temporaryPassword: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const parsed = readEmployeeForm(formData);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid employee.");
    }

    const managerError = await assertManagerAssignment(null, parsed.data.managerId);
    if (managerError) {
      return fail(managerError);
    }

    const employeeCode =
      parsed.data.employeeCode || nextEmployeeCode(await listEmployeeCodes());
    const temporaryPassword = generateTemporaryPassword();
    const displayName = employeeDisplayName(parsed.data);
    const loginAllowed = isLoginAllowedStatus(parsed.data.employmentStatus);

    const created = await db.transaction(async (tx) => {
      const [existingUser] = await tx
        .select({ id: user.id })
        .from(user)
        .where(eq(user.email, parsed.data.workEmail))
        .limit(1);
      if (existingUser) {
        throw new Error("An account with that work email already exists.");
      }

      const [existingCode] = await tx
        .select({ id: employees.id })
        .from(employees)
        .where(eq(employees.employeeCode, employeeCode))
        .limit(1);
      if (existingCode) {
        throw new Error("That employee code is already in use.");
      }

      const [createdUser] = await tx
        .insert(user)
        .values({
          name: displayName,
          email: parsed.data.workEmail,
          emailVerified: true,
          status: loginAllowed ? "ACTIVE" : "INACTIVE",
        })
        .returning({ id: user.id });

      await tx.insert(account).values({
        accountId: createdUser.id,
        providerId: "credential",
        userId: createdUser.id,
        password: await hashPassword(temporaryPassword),
      });

      const [employeeRole] = await tx
        .select({ id: roleDefinitions.id })
        .from(roleDefinitions)
        .where(eq(roleDefinitions.key, "EMPLOYEE"))
        .limit(1);
      if (!employeeRole) {
        throw new Error("The Employee role has not been seeded.");
      }

      await tx.insert(userRoles).values({
        userId: createdUser.id,
        roleId: employeeRole.id,
      });

      const [createdEmployee] = await tx
        .insert(employees)
        .values({
          userId: createdUser.id,
          employeeCode,
          firstName: parsed.data.firstName,
          lastName: parsed.data.lastName,
          workEmail: parsed.data.workEmail,
          phone: parsed.data.phone,
          departmentId: parsed.data.departmentId,
          designationId: parsed.data.designationId,
          managerId: parsed.data.managerId,
          joiningDate: parsed.data.joiningDate,
          employmentType: parsed.data.employmentType,
          employmentStatus: parsed.data.employmentStatus,
          workLocation: parsed.data.workLocation,
        })
        .returning({ id: employees.id });

      return createdEmployee;
    });

    await assignDefaultAttendancePolicy(created.id, parsed.data.joiningDate);
    await ensureLeaveBalancesForEmployee(created.id);

    await writeAuditLog({
      actorId: actor.id,
      action: "employee.created",
      entityType: "employee",
      entityId: created.id,
      afterData: {
        employeeCode,
        workEmail: parsed.data.workEmail,
        employmentStatus: parsed.data.employmentStatus,
      },
    });

    revalidatePeople(created.id);
    return ok({ id: created.id, temporaryPassword });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create employee.");
  }
}

export async function updateEmployeeAction(
  employeeId: string,
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const current = await getEmployeeRecord(employeeId);
    if (!current) {
      return fail("Employee not found.");
    }

    const parsed = readEmployeeForm(formData);
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid employee.");
    }

    const managerError = await assertManagerAssignment(
      employeeId,
      parsed.data.managerId,
    );
    if (managerError) {
      return fail(managerError);
    }

    const employeeCode =
      parsed.data.employeeCode || current.employeeCode;
    const loginAllowed = isLoginAllowedStatus(parsed.data.employmentStatus);

    await db.transaction(async (tx) => {
      if (parsed.data.workEmail !== current.workEmail) {
        const [existingUser] = await tx
          .select({ id: user.id })
          .from(user)
          .where(eq(user.email, parsed.data.workEmail))
          .limit(1);
        if (existingUser && existingUser.id !== current.userId) {
          throw new Error("An account with that work email already exists.");
        }
      }

      if (employeeCode !== current.employeeCode) {
        const [existingCode] = await tx
          .select({ id: employees.id })
          .from(employees)
          .where(eq(employees.employeeCode, employeeCode))
          .limit(1);
        if (existingCode) {
          throw new Error("That employee code is already in use.");
        }
      }

      await tx
        .update(employees)
        .set({
          employeeCode,
          firstName: parsed.data.firstName,
          lastName: parsed.data.lastName,
          workEmail: parsed.data.workEmail,
          phone: parsed.data.phone,
          departmentId: parsed.data.departmentId,
          designationId: parsed.data.designationId,
          managerId: parsed.data.managerId,
          joiningDate: parsed.data.joiningDate,
          employmentType: parsed.data.employmentType,
          employmentStatus: parsed.data.employmentStatus,
          workLocation: parsed.data.workLocation,
          updatedAt: new Date(),
        })
        .where(eq(employees.id, employeeId));

      await tx
        .update(user)
        .set({
          name: employeeDisplayName(parsed.data),
          email: parsed.data.workEmail,
          status: loginAllowed ? "ACTIVE" : "INACTIVE",
          updatedAt: new Date(),
        })
        .where(eq(user.id, current.userId));

      if (!loginAllowed) {
        await tx.delete(session).where(eq(session.userId, current.userId));
      }
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "employee.updated",
      entityType: "employee",
      entityId: employeeId,
      beforeData: current,
      afterData: parsed.data,
    });

    revalidatePeople(employeeId);
    return ok({ id: employeeId });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update employee.");
  }
}

export async function updateOwnEmployeeProfileAction(
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await getCurrentUser();
    if (!actor) {
      return fail("You must be signed in to continue.");
    }

    const current = await getEmployeeByUserId(actor.id);
    if (!current) {
      return fail("No employee profile is linked to this account.");
    }

    const parsed = employeeSelfUpdateSchema.safeParse({
      phone: formData.get("phone") ?? "",
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid profile.");
    }

    await db
      .update(employees)
      .set({
        phone: parsed.data.phone,
        updatedAt: new Date(),
      })
      .where(eq(employees.id, current.id));

    await writeAuditLog({
      actorId: actor.id,
      action: "employee.self_updated",
      entityType: "employee",
      entityId: current.id,
      beforeData: { phone: current.phone },
      afterData: { phone: parsed.data.phone },
    });

    revalidatePeople(current.id);
    return ok({ id: current.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update profile.");
  }
}

export async function setEmployeeStatusAction(
  employeeId: string,
  status: EmploymentStatus,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const current = await getEmployeeRecord(employeeId);
    if (!current) {
      return fail("Employee not found.");
    }

    const loginAllowed = isLoginAllowedStatus(status);

    await db.transaction(async (tx) => {
      await tx
        .update(employees)
        .set({
          employmentStatus: status,
          updatedAt: new Date(),
        })
        .where(eq(employees.id, employeeId));

      await tx
        .update(user)
        .set({
          status: loginAllowed ? "ACTIVE" : "INACTIVE",
          updatedAt: new Date(),
        })
        .where(eq(user.id, current.userId));

      if (!loginAllowed) {
        await tx.delete(session).where(eq(session.userId, current.userId));
      }
    });

    await writeAuditLog({
      actorId: actor.id,
      action: loginAllowed ? "employee.activated" : "employee.deactivated",
      entityType: "employee",
      entityId: employeeId,
      beforeData: { employmentStatus: current.employmentStatus },
      afterData: { employmentStatus: status },
    });

    revalidatePeople(employeeId);
    return ok({ id: employeeId });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to update employee status.",
    );
  }
}
