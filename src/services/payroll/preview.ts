import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { payrollItemLines, payrollItems, payrollPeriods, payslips } from "@/db/schema";
import {
  getActiveCompensation,
  listActiveBenefitEnrollments,
  listApprovedUnpaidExpenses,
  listCompensationComponents,
  listEffectiveStatutoryRules,
  listPayrollEmployees,
  listUnpaidLeaveInPeriod,
} from "@/db/queries/payroll";
import { datesOverlap, inclusiveDayCount } from "@/lib/payroll-constants";
import { summarizePayroll, type PayrollComponentInput } from "@/services/payroll/calculate";

function overlapDays(
  leaveStart: string,
  leaveEnd: string,
  periodStart: string,
  periodEnd: string,
) {
  if (!datesOverlap(leaveStart, leaveEnd, periodStart, periodEnd)) {
    return 0;
  }
  const start = leaveStart > periodStart ? leaveStart : periodStart;
  const end = leaveEnd < periodEnd ? leaveEnd : periodEnd;
  return inclusiveDayCount(start, end);
}

export async function rebuildPayrollPreview(period: {
  id: string;
  startDate: string;
  endDate: string;
}) {
  const employees = await listPayrollEmployees();
  const rules = await listEffectiveStatutoryRules(period.endDate);
  const latestByCode = new Map<string, (typeof rules)[number]>();
  for (const rule of rules) {
    if (!latestByCode.has(rule.code)) {
      latestByCode.set(rule.code, rule);
    }
  }
  const statutoryRules = [...latestByCode.values()].map((rule) => ({
    code: rule.code,
    name: rule.name,
    config: rule.config,
  }));

  await db
    .delete(payslips)
    .where(and(eq(payslips.periodId, period.id), ne(payslips.status, "VOID")));
  await db.delete(payrollItems).where(eq(payrollItems.periodId, period.id));

  const periodDays = inclusiveDayCount(period.startDate, period.endDate);
  let employeeCount = 0;

  for (const employee of employees) {
    const compensation = await getActiveCompensation(employee.id);
    if (!compensation) {
      continue;
    }
    const components = (await listCompensationComponents(compensation.structureId)).map(
      (component) =>
        ({
          code: component.code,
          name: component.name,
          kind: component.kind as PayrollComponentInput["kind"],
          calcType: component.calcType as PayrollComponentInput["calcType"],
          amount: component.amount,
          percent: component.percent,
          baseComponentCode: component.baseComponentCode,
          sortOrder: component.sortOrder,
        }) satisfies PayrollComponentInput,
    );
    const benefits = await listActiveBenefitEnrollments(employee.id, period.endDate);
    const reimbursements = (await listApprovedUnpaidExpenses(employee.id)).map((claim) => ({
      title: claim.title,
      amount: claim.totalAmount,
    }));
    const unpaidLeave = await listUnpaidLeaveInPeriod(
      employee.id,
      period.startDate,
      period.endDate,
    );
    const lopDays = unpaidLeave.reduce((sum, row) => {
      const overlap = overlapDays(
        row.startDate,
        row.endDate,
        period.startDate,
        period.endDate,
      );
      return sum + Math.min(Number(row.duration), overlap);
    }, 0);

    const summary = summarizePayroll({
      monthlyGross: compensation.monthlyGross,
      components,
      statutoryRules,
      benefits,
      reimbursements,
      lopDays,
      periodDays,
    });

    const [item] = await db
      .insert(payrollItems)
      .values({
        periodId: period.id,
        employeeId: employee.id,
        compensationId: compensation.id,
        grossAmount: summary.grossAmount,
        deductionAmount: summary.deductionAmount,
        reimbursementAmount: summary.reimbursementAmount,
        netAmount: summary.netAmount,
        lopDays: lopDays.toFixed(2),
      })
      .returning({ id: payrollItems.id });

    if (summary.lines.length > 0) {
      await db.insert(payrollItemLines).values(
        summary.lines.map((line) => ({
          itemId: item.id,
          code: line.code,
          name: line.name,
          kind: line.kind,
          amount: line.amount,
          sortOrder: line.sortOrder,
        })),
      );
    }
    employeeCount += 1;
  }

  await db
    .update(payrollPeriods)
    .set({
      status: "PREVIEW",
      previewedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(payrollPeriods.id, period.id));

  return { employeeCount, statutoryRuleCount: statutoryRules.length };
}
