"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { employees, session, user } from "@/db/schema";
import { getEmployeeByUserId, getEmployeeRecord } from "@/db/queries/employees";
import {
  detectLifecycleChanges,
  loadLifecycleLabels,
  organizationEffectiveDate,
  writeEmploymentHistory,
} from "@/services/employees/history";
import {
  assertManagerAssignment,
  createEmployeeRecord,
} from "@/services/employees/create";
import { applyEmploymentStatusChange } from "@/services/employees/status";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import {
  employeeDisplayName,
  isLoginAllowedStatus,
  type EmploymentStatus,
} from "@/lib/hrms-constants";
import { requirePermission } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";
import {
  employeeSelfUpdateSchema,
  employeeWriteSchema,
} from "@/lib/validators/employees";

function revalidatePeople(employeeId?: string) {
  revalidatePath("/members");
  revalidatePath("/projects");
  if (employeeId) {
    revalidatePath("/members");
  }
}

export async function createMemberAction(
  formData: FormData,
): Promise<ActionResult<{ temporaryPassword: string }>> {
  try {
    const actor = await requirePermission("employees.manage");
    const firstName = String(formData.get("firstName") ?? "").trim();
    const lastName = String(formData.get("lastName") ?? "").trim();
    const workEmail = String(formData.get("workEmail") ?? "").trim().toLowerCase();
    if (!firstName || !lastName || !workEmail) {
      return fail("First name, last name, and work email are required.");
    }

    const created = await createEmployeeRecord({
      actorId: actor.id,
      data: {
        firstName,
        lastName,
        workEmail,
        phone: null,
        employeeCode: "",
        departmentId: null,
        designationId: null,
        managerId: null,
        secondaryManagerId: null,
        joiningDate: new Date().toISOString().slice(0, 10),
        confirmationDate: null,
        probationEndDate: null,
        employmentType: "FULL_TIME",
        employmentStatus: "ACTIVE",
        workLocation: "OFFICE",
        legalEntityId: null,
        officeId: null,
        businessUnitId: null,
        costCenterId: null,
        jobGradeId: null,
        jobLevelId: null,
      },
    });

    revalidatePeople(created.id);
    if (!created.temporaryPassword) {
      return fail("Unable to create member login.");
    }
    return ok({ temporaryPassword: created.temporaryPassword });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create member.");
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
    secondaryManagerId: formData.get("secondaryManagerId") ?? "",
    joiningDate: formData.get("joiningDate"),
    confirmationDate: formData.get("confirmationDate") ?? "",
    probationEndDate: formData.get("probationEndDate") ?? "",
    employmentType: formData.get("employmentType"),
    employmentStatus: formData.get("employmentStatus"),
    workLocation: formData.get("workLocation"),
    legalEntityId: formData.get("legalEntityId") ?? "",
    officeId: formData.get("officeId") ?? "",
    businessUnitId: formData.get("businessUnitId") ?? "",
    costCenterId: formData.get("costCenterId") ?? "",
    jobGradeId: formData.get("jobGradeId") ?? "",
    jobLevelId: formData.get("jobLevelId") ?? "",
  });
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

    const created = await createEmployeeRecord({
      actorId: actor.id,
      data: parsed.data,
    });

    revalidatePeople(created.id);
    if (!created.temporaryPassword) {
      return fail("Unable to create employee login.");
    }
    return ok({ id: created.id, temporaryPassword: created.temporaryPassword });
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
    if (parsed.data.secondaryManagerId === employeeId) {
      return fail("An employee cannot be their own secondary manager.");
    }
    if (
      parsed.data.secondaryManagerId &&
      parsed.data.secondaryManagerId === parsed.data.managerId
    ) {
      return fail("Secondary manager must be different from the reporting manager.");
    }

    const employeeCode =
      parsed.data.employeeCode || current.employeeCode;
    const loginAllowed = isLoginAllowedStatus(parsed.data.employmentStatus);
    const [lifecycleLabels, effectiveDate] = await Promise.all([
      loadLifecycleLabels(),
      organizationEffectiveDate(),
    ]);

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
          secondaryManagerId: parsed.data.secondaryManagerId,
          joiningDate: parsed.data.joiningDate,
          confirmationDate: parsed.data.confirmationDate,
          probationEndDate: parsed.data.probationEndDate,
          employmentType: parsed.data.employmentType,
          employmentStatus: parsed.data.employmentStatus,
          workLocation: parsed.data.workLocation,
          legalEntityId: parsed.data.legalEntityId,
          officeId: parsed.data.officeId,
          businessUnitId: parsed.data.businessUnitId,
          costCenterId: parsed.data.costCenterId,
          jobGradeId: parsed.data.jobGradeId,
          jobLevelId: parsed.data.jobLevelId,
          updatedAt: new Date(),
        })
        .where(eq(employees.id, employeeId));

      await writeEmploymentHistory(tx, {
        employeeId,
        actorId: actor.id,
        effectiveDate,
        changes: [
          ...detectLifecycleChanges({
            previous: current,
            next: parsed.data,
            labels: lifecycleLabels,
          }),
          ...(parsed.data.confirmationDate &&
          parsed.data.confirmationDate !== current.confirmationDate
            ? [
                {
                  eventType: "CONFIRMATION" as const,
                  fromValue: current.confirmationDate,
                  toValue: parsed.data.confirmationDate,
                },
              ]
            : []),
        ],
      });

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
    await applyEmploymentStatusChange({
      actorId: actor.id,
      employeeId,
      status,
    });
    revalidatePeople(employeeId);
    return ok({ id: employeeId });
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Unable to update employee status.",
    );
  }
}
