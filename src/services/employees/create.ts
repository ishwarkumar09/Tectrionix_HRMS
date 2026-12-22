import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  account,
  employees,
  roleDefinitions,
  user,
  userRoles,
} from "@/db/schema";
import {
  findPossibleDuplicateEmployees,
  getEmployeeRecord,
  listEmployeeCodes,
  listManagerLinks,
} from "@/db/queries/employees";
import { assignDefaultAttendancePolicy } from "@/lib/assign-attendance-policy";
import { writeAuditLog } from "@/lib/audit";
import { nextEmployeeCode } from "@/lib/employee-code";
import {
  employeeDisplayName,
  isLoginAllowedStatus,
} from "@/lib/hrms-constants";
import { wouldCreateManagerCycle } from "@/lib/manager-hierarchy";
import { generateTemporaryPassword } from "@/lib/temporary-password";
import type { EmployeeWriteInput } from "@/lib/validators/employees";
import { ensureLeaveBalancesForEmployee } from "@/services/leave/balances";
import { writeEmploymentHistory } from "@/services/employees/history";

export async function assertManagerAssignment(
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

  if (
    employeeId &&
    wouldCreateManagerCycle(employeeId, managerId, await listManagerLinks())
  ) {
    return "That manager assignment would create a reporting cycle.";
  }

  return null;
}

export async function createEmployeeRecord(input: {
  actorId: string;
  data: EmployeeWriteInput;
  historyNote?: string;
}) {
  const managerError = await assertManagerAssignment(null, input.data.managerId);
  if (managerError) {
    throw new Error(managerError);
  }
  if (
    input.data.secondaryManagerId &&
    input.data.secondaryManagerId === input.data.managerId
  ) {
    throw new Error("Secondary manager must be different from the reporting manager.");
  }

  const duplicates = await findPossibleDuplicateEmployees({
    firstName: input.data.firstName,
    lastName: input.data.lastName,
    workEmail: input.data.workEmail,
    phone: input.data.phone,
  });
  if (duplicates.some((row) => row.workEmail === input.data.workEmail)) {
    throw new Error("An employee with that work email already exists.");
  }

  const employeeCode =
    input.data.employeeCode || nextEmployeeCode(await listEmployeeCodes());
  const temporaryPassword = generateTemporaryPassword();
  const displayName = employeeDisplayName(input.data);
  const loginAllowed = isLoginAllowedStatus(input.data.employmentStatus);

  const created = await db.transaction(async (tx) => {
    const [existingUser] = await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, input.data.workEmail))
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
        email: input.data.workEmail,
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
        firstName: input.data.firstName,
        lastName: input.data.lastName,
        workEmail: input.data.workEmail,
        phone: input.data.phone,
        departmentId: input.data.departmentId,
        designationId: input.data.designationId,
        managerId: input.data.managerId,
        secondaryManagerId: input.data.secondaryManagerId,
        joiningDate: input.data.joiningDate,
        confirmationDate: input.data.confirmationDate,
        probationEndDate: input.data.probationEndDate,
        employmentType: input.data.employmentType,
        employmentStatus: input.data.employmentStatus,
        workLocation: input.data.workLocation,
        legalEntityId: input.data.legalEntityId,
        officeId: input.data.officeId,
        businessUnitId: input.data.businessUnitId,
        costCenterId: input.data.costCenterId,
        jobGradeId: input.data.jobGradeId,
        jobLevelId: input.data.jobLevelId,
      })
      .returning({ id: employees.id });

    await writeEmploymentHistory(tx, {
      employeeId: createdEmployee.id,
      actorId: input.actorId,
      effectiveDate: input.data.joiningDate,
      changes: [
        {
          eventType: "JOINING",
          toValue: input.data.employmentStatus,
          notes: input.historyNote ?? "Employee record created",
        },
        ...(input.data.probationEndDate
          ? [
              {
                eventType: "PROBATION" as const,
                toValue: input.data.probationEndDate,
              },
            ]
          : []),
      ],
    });

    return createdEmployee;
  });

  await assignDefaultAttendancePolicy(created.id, input.data.joiningDate);
  await ensureLeaveBalancesForEmployee(created.id);

  await writeAuditLog({
    actorId: input.actorId,
    action: "employee.created",
    entityType: "employee",
    entityId: created.id,
    afterData: {
      employeeCode,
      workEmail: input.data.workEmail,
      employmentStatus: input.data.employmentStatus,
    },
  });

  return { id: created.id, temporaryPassword, employeeCode };
}
