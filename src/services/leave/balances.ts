import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  employeeLeaveBalances,
  employees,
  leaveBalanceTransactions,
  leavePolicies,
} from "@/db/schema";
import { getEmployeeRecord } from "@/db/queries/employees";
import { getLocalWorkDate } from "@/lib/attendance-dates";
import {
  accruedForPolicy,
  computeAvailableBalance,
} from "@/lib/leave-calculations";
import { currentLeaveYear } from "@/lib/leave-constants";
import { getOrganizationTimezone } from "@/lib/organization";

export async function ensureLeaveBalancesForEmployee(
  employeeId: string,
  periodYear?: number,
) {
  const employee = await getEmployeeRecord(employeeId);
  if (!employee) {
    return;
  }

  const timezone = await getOrganizationTimezone();
  const today = getLocalWorkDate(new Date(), timezone);
  const year = periodYear ?? currentLeaveYear(today);
  const policies = await db.select().from(leavePolicies);

  for (const policy of policies) {
    if (policy.effectiveFrom > `${year}-12-31`) {
      continue;
    }
    if (policy.effectiveTo && policy.effectiveTo < `${year}-01-01`) {
      continue;
    }

    const [existing] = await db
      .select({ id: employeeLeaveBalances.id })
      .from(employeeLeaveBalances)
      .where(
        and(
          eq(employeeLeaveBalances.employeeId, employeeId),
          eq(employeeLeaveBalances.leavePolicyId, policy.id),
          eq(employeeLeaveBalances.periodYear, year),
        ),
      )
      .limit(1);

    if (existing) {
      continue;
    }

    const accrued = accruedForPolicy({
      accrualType: policy.accrualType,
      annualAllowance: Number(policy.annualAllowance),
      periodYear: year,
      asOfDate: today,
    });
    const available = computeAvailableBalance({
      openingBalance: 0,
      accrued,
      used: 0,
      adjusted: 0,
    });

    await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(employeeLeaveBalances)
        .values({
          employeeId,
          leavePolicyId: policy.id,
          periodYear: year,
          openingBalance: 0,
          accrued,
          used: 0,
          adjusted: 0,
          available,
        })
        .onConflictDoNothing({
          target: [
            employeeLeaveBalances.employeeId,
            employeeLeaveBalances.leavePolicyId,
            employeeLeaveBalances.periodYear,
          ],
        })
        .returning({ id: employeeLeaveBalances.id });

      if (!created || accrued <= 0) {
        return;
      }

      await tx.insert(leaveBalanceTransactions).values({
        employeeId,
        leavePolicyId: policy.id,
        transactionType: "ACCRUAL",
        amount: accrued,
        description: `Leave accrual for ${year}`,
        createdBy: employee.userId,
      });
    });
  }
}

export async function ensureLeaveBalancesForAllEmployees() {
  const rows = await db.select({ id: employees.id }).from(employees);
  for (const employee of rows) {
    await ensureLeaveBalancesForEmployee(employee.id);
  }
}
