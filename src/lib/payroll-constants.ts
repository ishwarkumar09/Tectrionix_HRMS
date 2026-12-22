export const COMPENSATION_COMPONENT_KINDS = ["EARNING", "DEDUCTION"] as const;
export const COMPENSATION_CALC_TYPES = ["FIXED", "PERCENT_OF"] as const;
export const COMPENSATION_STATUSES = ["ACTIVE", "SUPERSEDED"] as const;

export const BENEFIT_ENROLLMENT_STATUSES = ["ACTIVE", "ENDED"] as const;

export const STATUTORY_METHODS = [
  "PERCENT_OF_COMPONENT",
  "PERCENT_OF_GROSS",
  "FIXED",
] as const;

export const PAYROLL_PERIOD_STATUSES = [
  "DRAFT",
  "PREVIEW",
  "PENDING_APPROVAL",
  "APPROVED",
  "LOCKED",
  "REVERSED",
] as const;

export const PAYSLIP_STATUSES = ["ISSUED", "VOID"] as const;

export const EXPENSE_CLAIM_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "APPROVED",
  "REJECTED",
  "REIMBURSED",
  "CANCELLED",
] as const;

export const TRAVEL_REQUEST_STATUSES = [
  "SUBMITTED",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const;

export type CompensationComponentKind = (typeof COMPENSATION_COMPONENT_KINDS)[number];
export type CompensationCalcType = (typeof COMPENSATION_CALC_TYPES)[number];
export type CompensationStatus = (typeof COMPENSATION_STATUSES)[number];
export type BenefitEnrollmentStatus = (typeof BENEFIT_ENROLLMENT_STATUSES)[number];
export type StatutoryMethod = (typeof STATUTORY_METHODS)[number];
export type PayrollPeriodStatus = (typeof PAYROLL_PERIOD_STATUSES)[number];
export type PayslipStatus = (typeof PAYSLIP_STATUSES)[number];
export type ExpenseClaimStatus = (typeof EXPENSE_CLAIM_STATUSES)[number];
export type TravelRequestStatus = (typeof TRAVEL_REQUEST_STATUSES)[number];

export function payrollStatusLabel(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function periodBounds(year: number, month: number) {
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const end = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  return { start, end, days: lastDay };
}

export function datesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
) {
  return startA <= endB && startB <= endA;
}

export function inclusiveDayCount(start: string, end: string) {
  const from = Date.parse(`${start}T00:00:00Z`);
  const to = Date.parse(`${end}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to) || to < from) {
    return 0;
  }
  return Math.floor((to - from) / 86_400_000) + 1;
}

export const DEFAULT_EXPENSE_CATEGORIES = [
  { code: "TRAVEL", name: "Travel" },
  { code: "MEALS", name: "Meals" },
  { code: "SUPPLIES", name: "Supplies" },
  { code: "OTHER", name: "Other" },
] as const;
