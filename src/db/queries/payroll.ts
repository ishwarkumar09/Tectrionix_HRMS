import { and, asc, desc, eq, gte, inArray, isNull, lte, or } from "drizzle-orm";
import { db } from "@/db";
import {
  benefitEnrollments,
  benefitPlans,
  compensationComponents,
  compensationStructures,
  employeeCompensations,
  employees,
  expenseCategories,
  expenseClaimItems,
  expenseClaims,
  leaveRequests,
  leaveTypes,
  payrollItemLines,
  payrollItems,
  payrollPeriods,
  payslipLines,
  payslips,
  statutoryRules,
  travelRequests,
} from "@/db/schema";

export async function listCompensationStructures() {
  return db
    .select()
    .from(compensationStructures)
    .orderBy(asc(compensationStructures.name));
}

export async function getCompensationStructure(id: string) {
  const [row] = await db
    .select()
    .from(compensationStructures)
    .where(eq(compensationStructures.id, id))
    .limit(1);
  return row ?? null;
}

export async function listCompensationComponents(structureId: string) {
  return db
    .select()
    .from(compensationComponents)
    .where(eq(compensationComponents.structureId, structureId))
    .orderBy(asc(compensationComponents.sortOrder), asc(compensationComponents.code));
}

export async function listEmployeeCompensations() {
  return db
    .select({
      id: employeeCompensations.id,
      employeeId: employeeCompensations.employeeId,
      structureId: employeeCompensations.structureId,
      annualCtc: employeeCompensations.annualCtc,
      monthlyGross: employeeCompensations.monthlyGross,
      effectiveFrom: employeeCompensations.effectiveFrom,
      effectiveTo: employeeCompensations.effectiveTo,
      status: employeeCompensations.status,
      notes: employeeCompensations.notes,
      structureName: compensationStructures.name,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(employeeCompensations)
    .innerJoin(employees, eq(employeeCompensations.employeeId, employees.id))
    .innerJoin(
      compensationStructures,
      eq(employeeCompensations.structureId, compensationStructures.id),
    )
    .orderBy(desc(employeeCompensations.effectiveFrom));
}

export async function getActiveCompensation(employeeId: string) {
  const [row] = await db
    .select()
    .from(employeeCompensations)
    .where(
      and(
        eq(employeeCompensations.employeeId, employeeId),
        eq(employeeCompensations.status, "ACTIVE"),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function listCompensationHistory(employeeId: string) {
  return db
    .select({
      id: employeeCompensations.id,
      structureName: compensationStructures.name,
      annualCtc: employeeCompensations.annualCtc,
      monthlyGross: employeeCompensations.monthlyGross,
      effectiveFrom: employeeCompensations.effectiveFrom,
      effectiveTo: employeeCompensations.effectiveTo,
      status: employeeCompensations.status,
      notes: employeeCompensations.notes,
    })
    .from(employeeCompensations)
    .innerJoin(
      compensationStructures,
      eq(employeeCompensations.structureId, compensationStructures.id),
    )
    .where(eq(employeeCompensations.employeeId, employeeId))
    .orderBy(desc(employeeCompensations.effectiveFrom));
}

export async function listBenefitPlans() {
  return db.select().from(benefitPlans).orderBy(asc(benefitPlans.name));
}

export async function listBenefitEnrollments(employeeId?: string) {
  const filters = employeeId ? [eq(benefitEnrollments.employeeId, employeeId)] : [];
  return db
    .select({
      id: benefitEnrollments.id,
      planId: benefitEnrollments.planId,
      employeeId: benefitEnrollments.employeeId,
      status: benefitEnrollments.status,
      startedOn: benefitEnrollments.startedOn,
      endedOn: benefitEnrollments.endedOn,
      planName: benefitPlans.name,
      employeeContribution: benefitPlans.employeeContribution,
      employerContribution: benefitPlans.employerContribution,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(benefitEnrollments)
    .innerJoin(benefitPlans, eq(benefitEnrollments.planId, benefitPlans.id))
    .innerJoin(employees, eq(benefitEnrollments.employeeId, employees.id))
    .where(filters.length > 0 ? and(...filters) : undefined)
    .orderBy(desc(benefitEnrollments.startedOn));
}

export async function listActiveBenefitEnrollments(employeeId: string, onDate: string) {
  return db
    .select({
      name: benefitPlans.name,
      employeeContribution: benefitPlans.employeeContribution,
      employerContribution: benefitPlans.employerContribution,
    })
    .from(benefitEnrollments)
    .innerJoin(benefitPlans, eq(benefitEnrollments.planId, benefitPlans.id))
    .where(
      and(
        eq(benefitEnrollments.employeeId, employeeId),
        eq(benefitEnrollments.status, "ACTIVE"),
        lte(benefitEnrollments.startedOn, onDate),
        or(isNull(benefitEnrollments.endedOn), gte(benefitEnrollments.endedOn, onDate)),
      ),
    );
}

export async function listStatutoryRules() {
  return db
    .select()
    .from(statutoryRules)
    .orderBy(asc(statutoryRules.code), desc(statutoryRules.version));
}

export async function listEffectiveStatutoryRules(onDate: string) {
  return db
    .select()
    .from(statutoryRules)
    .where(
      and(
        eq(statutoryRules.isActive, true),
        lte(statutoryRules.effectiveFrom, onDate),
        or(isNull(statutoryRules.effectiveTo), gte(statutoryRules.effectiveTo, onDate)),
      ),
    )
    .orderBy(asc(statutoryRules.code), desc(statutoryRules.version));
}

export async function listPayrollPeriods() {
  return db
    .select()
    .from(payrollPeriods)
    .orderBy(desc(payrollPeriods.year), desc(payrollPeriods.month));
}

export async function getPayrollPeriod(id: string) {
  const [row] = await db
    .select()
    .from(payrollPeriods)
    .where(eq(payrollPeriods.id, id))
    .limit(1);
  return row ?? null;
}

export async function listPayrollItems(periodId: string) {
  return db
    .select({
      id: payrollItems.id,
      employeeId: payrollItems.employeeId,
      grossAmount: payrollItems.grossAmount,
      deductionAmount: payrollItems.deductionAmount,
      reimbursementAmount: payrollItems.reimbursementAmount,
      netAmount: payrollItems.netAmount,
      lopDays: payrollItems.lopDays,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(payrollItems)
    .innerJoin(employees, eq(payrollItems.employeeId, employees.id))
    .where(eq(payrollItems.periodId, periodId))
    .orderBy(asc(employees.employeeCode));
}

export async function listPayrollItemLines(itemId: string) {
  return db
    .select()
    .from(payrollItemLines)
    .where(eq(payrollItemLines.itemId, itemId))
    .orderBy(asc(payrollItemLines.sortOrder));
}

export async function listPayslips(employeeId?: string) {
  const filters = employeeId ? [eq(payslips.employeeId, employeeId)] : [];
  return db
    .select({
      id: payslips.id,
      periodId: payslips.periodId,
      employeeId: payslips.employeeId,
      status: payslips.status,
      issuedAt: payslips.issuedAt,
      year: payrollPeriods.year,
      month: payrollPeriods.month,
      netAmount: payslips.netAmount,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(payslips)
    .innerJoin(payrollPeriods, eq(payslips.periodId, payrollPeriods.id))
    .innerJoin(employees, eq(payslips.employeeId, employees.id))
    .where(filters.length > 0 ? and(...filters) : undefined)
    .orderBy(desc(payrollPeriods.year), desc(payrollPeriods.month), desc(payslips.issuedAt));
}

export async function getPayslip(id: string) {
  const [row] = await db
    .select({
      id: payslips.id,
      periodId: payslips.periodId,
      itemId: payslips.itemId,
      employeeId: payslips.employeeId,
      status: payslips.status,
      issuedAt: payslips.issuedAt,
      year: payrollPeriods.year,
      month: payrollPeriods.month,
      startDate: payrollPeriods.startDate,
      endDate: payrollPeriods.endDate,
      grossAmount: payslips.grossAmount,
      deductionAmount: payslips.deductionAmount,
      reimbursementAmount: payslips.reimbursementAmount,
      netAmount: payslips.netAmount,
      lopDays: payslips.lopDays,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
    })
    .from(payslips)
    .innerJoin(payrollPeriods, eq(payslips.periodId, payrollPeriods.id))
    .innerJoin(employees, eq(payslips.employeeId, employees.id))
    .where(eq(payslips.id, id))
    .limit(1);
  return row ?? null;
}

export async function listPayslipLines(payslipId: string) {
  return db
    .select()
    .from(payslipLines)
    .where(eq(payslipLines.payslipId, payslipId))
    .orderBy(asc(payslipLines.sortOrder));
}

export async function listExpenseCategories() {
  return db
    .select()
    .from(expenseCategories)
    .where(eq(expenseCategories.isActive, true))
    .orderBy(asc(expenseCategories.name));
}

export async function listExpenseClaims(employeeId?: string) {
  const filters = employeeId ? [eq(expenseClaims.employeeId, employeeId)] : [];
  return db
    .select({
      id: expenseClaims.id,
      employeeId: expenseClaims.employeeId,
      title: expenseClaims.title,
      status: expenseClaims.status,
      totalAmount: expenseClaims.totalAmount,
      incurredOn: expenseClaims.incurredOn,
      notes: expenseClaims.notes,
      receiptFileName: expenseClaims.receiptFileName,
      reviewNote: expenseClaims.reviewNote,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
      managerId: employees.managerId,
    })
    .from(expenseClaims)
    .innerJoin(employees, eq(expenseClaims.employeeId, employees.id))
    .where(filters.length > 0 ? and(...filters) : undefined)
    .orderBy(desc(expenseClaims.createdAt));
}

export async function getExpenseClaim(id: string) {
  const [row] = await db
    .select()
    .from(expenseClaims)
    .where(eq(expenseClaims.id, id))
    .limit(1);
  return row ?? null;
}

export async function listExpenseClaimItems(claimId: string) {
  return db
    .select({
      id: expenseClaimItems.id,
      description: expenseClaimItems.description,
      amount: expenseClaimItems.amount,
      categoryName: expenseCategories.name,
    })
    .from(expenseClaimItems)
    .innerJoin(expenseCategories, eq(expenseClaimItems.categoryId, expenseCategories.id))
    .where(eq(expenseClaimItems.claimId, claimId));
}

export async function listApprovedUnpaidExpenses(employeeId: string) {
  return db
    .select({
      id: expenseClaims.id,
      title: expenseClaims.title,
      totalAmount: expenseClaims.totalAmount,
    })
    .from(expenseClaims)
    .where(
      and(
        eq(expenseClaims.employeeId, employeeId),
        eq(expenseClaims.status, "APPROVED"),
        isNull(expenseClaims.payrollPeriodId),
      ),
    );
}

export async function listTravelRequests(employeeId?: string) {
  const filters = employeeId ? [eq(travelRequests.employeeId, employeeId)] : [];
  return db
    .select({
      id: travelRequests.id,
      employeeId: travelRequests.employeeId,
      destination: travelRequests.destination,
      purpose: travelRequests.purpose,
      startDate: travelRequests.startDate,
      endDate: travelRequests.endDate,
      estimatedAmount: travelRequests.estimatedAmount,
      status: travelRequests.status,
      reviewNote: travelRequests.reviewNote,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
      managerId: employees.managerId,
    })
    .from(travelRequests)
    .innerJoin(employees, eq(travelRequests.employeeId, employees.id))
    .where(filters.length > 0 ? and(...filters) : undefined)
    .orderBy(desc(travelRequests.createdAt));
}

export async function getTravelRequest(id: string) {
  const [row] = await db
    .select()
    .from(travelRequests)
    .where(eq(travelRequests.id, id))
    .limit(1);
  return row ?? null;
}

export async function listPayrollEmployees() {
  return db
    .select({
      id: employees.id,
      employeeCode: employees.employeeCode,
      firstName: employees.firstName,
      lastName: employees.lastName,
      employmentStatus: employees.employmentStatus,
    })
    .from(employees)
    .where(inArray(employees.employmentStatus, ["ACTIVE", "ON_LEAVE"]))
    .orderBy(asc(employees.employeeCode));
}

export async function listUnpaidLeaveInPeriod(
  employeeId: string,
  startDate: string,
  endDate: string,
) {
  return db
    .select({
      startDate: leaveRequests.startDate,
      endDate: leaveRequests.endDate,
      duration: leaveRequests.duration,
    })
    .from(leaveRequests)
    .innerJoin(leaveTypes, eq(leaveRequests.leaveTypeId, leaveTypes.id))
    .where(
      and(
        eq(leaveRequests.employeeId, employeeId),
        eq(leaveRequests.status, "APPROVED"),
        eq(leaveTypes.isPaid, false),
        lte(leaveRequests.startDate, endDate),
        gte(leaveRequests.endDate, startDate),
      ),
    );
}
