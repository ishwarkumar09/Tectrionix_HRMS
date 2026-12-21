import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  attendancePolicies,
  employeeAttendancePolicies,
  employees,
} from "@/db/schema";

export async function assignDefaultAttendancePolicy(
  employeeId: string,
  effectiveFrom: string,
) {
  const [policy] = await db
    .select({ id: attendancePolicies.id })
    .from(attendancePolicies)
    .where(eq(attendancePolicies.isDefault, true))
    .limit(1);

  if (!policy) {
    return;
  }

  const [existing] = await db
    .select({ id: employeeAttendancePolicies.id })
    .from(employeeAttendancePolicies)
    .where(
      and(
        eq(employeeAttendancePolicies.employeeId, employeeId),
        isNull(employeeAttendancePolicies.effectiveTo),
      ),
    )
    .limit(1);

  if (existing) {
    return;
  }

  await db.insert(employeeAttendancePolicies).values({
    employeeId,
    policyId: policy.id,
    effectiveFrom,
  });
}

export async function assignDefaultPolicyToUnassignedEmployees() {
  const employeeRows = await db
    .select({
      id: employees.id,
      joiningDate: employees.joiningDate,
    })
    .from(employees);

  for (const employee of employeeRows) {
    await assignDefaultAttendancePolicy(employee.id, employee.joiningDate);
  }
}
