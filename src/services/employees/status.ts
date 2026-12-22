import { eq } from "drizzle-orm";
import { db } from "@/db";
import { employees, session, user } from "@/db/schema";
import { getEmployeeRecord } from "@/db/queries/employees";
import { writeAuditLog } from "@/lib/audit";
import {
  isLoginAllowedStatus,
  type EmploymentStatus,
} from "@/lib/hrms-constants";
import { detectLifecycleChanges, writeEmploymentHistory } from "@/services/employees/history";
import { organizationEffectiveDate } from "@/services/employees/history";

export async function applyEmploymentStatusChange(input: {
  actorId: string;
  employeeId: string;
  status: EmploymentStatus;
  notes?: string;
}) {
  const current = await getEmployeeRecord(input.employeeId);
  if (!current) {
    throw new Error("Employee not found.");
  }

  const loginAllowed = isLoginAllowedStatus(input.status);
  const effectiveDate = await organizationEffectiveDate();

  await db.transaction(async (tx) => {
    await tx
      .update(employees)
      .set({
        employmentStatus: input.status,
        updatedAt: new Date(),
      })
      .where(eq(employees.id, input.employeeId));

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

    await writeEmploymentHistory(tx, {
      employeeId: input.employeeId,
      actorId: input.actorId,
      effectiveDate,
      changes: detectLifecycleChanges({
        previous: current,
        next: { ...current, employmentStatus: input.status },
        labels: {},
      }).map((change) => ({
        ...change,
        notes: input.notes ?? change.notes,
      })),
    });
  });

  await writeAuditLog({
    actorId: input.actorId,
    action: loginAllowed ? "employee.activated" : "employee.deactivated",
    entityType: "employee",
    entityId: input.employeeId,
    beforeData: { employmentStatus: current.employmentStatus },
    afterData: { employmentStatus: input.status },
  });

  return current;
}
