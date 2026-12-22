import { z } from "zod";
import { isMoneyAmount } from "@/lib/money";
import {
  COMPENSATION_CALC_TYPES,
  COMPENSATION_COMPONENT_KINDS,
  EXPENSE_CLAIM_STATUSES,
  STATUTORY_METHODS,
  TRAVEL_REQUEST_STATUSES,
} from "@/lib/payroll-constants";

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value.length === 0 ? null : value));

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date.");

const moneyAmount = z
  .string()
  .trim()
  .refine(isMoneyAmount, "Enter a valid amount.")
  .transform((value) => {
    const [rupees, fraction = ""] = value.split(".");
    return `${rupees}.${(fraction + "00").slice(0, 2)}`;
  });

const optionalMoney = z
  .string()
  .trim()
  .transform((value) => (value.length === 0 ? null : value))
  .pipe(moneyAmount.nullable());

export const structureWriteSchema = z.object({
  name: z.string().trim().min(2, "Name is required.").max(120),
  description: optionalText,
});

export const componentWriteSchema = z
  .object({
    structureId: z.uuid(),
    code: z
      .string()
      .trim()
      .min(2, "Code is required.")
      .max(20)
      .transform((value) => value.toUpperCase()),
    name: z.string().trim().min(2, "Name is required.").max(80),
    kind: z.enum(COMPENSATION_COMPONENT_KINDS),
    calcType: z.enum(COMPENSATION_CALC_TYPES),
    amount: optionalMoney,
    percent: z
      .string()
      .trim()
      .transform((value) => (value.length === 0 ? null : value)),
    baseComponentCode: optionalText,
    sortOrder: z.coerce.number().int().min(1).max(99),
  })
  .superRefine((value, ctx) => {
    if (value.calcType === "FIXED" && !value.amount) {
      ctx.addIssue({ code: "custom", message: "Enter a fixed amount.", path: ["amount"] });
    }
    if (value.calcType === "PERCENT_OF") {
      if (!value.percent) {
        ctx.addIssue({ code: "custom", message: "Enter a percent.", path: ["percent"] });
      }
      if (!value.baseComponentCode) {
        ctx.addIssue({
          code: "custom",
          message: "Choose the base component.",
          path: ["baseComponentCode"],
        });
      }
    }
  });

export const compensationAssignSchema = z.object({
  employeeId: z.uuid(),
  structureId: z.uuid(),
  annualCtc: moneyAmount,
  monthlyGross: moneyAmount,
  effectiveFrom: isoDate,
  notes: optionalText,
});

export const benefitPlanWriteSchema = z.object({
  name: z.string().trim().min(2, "Name is required.").max(120),
  description: optionalText,
  employeeContribution: moneyAmount,
  employerContribution: moneyAmount,
});

export const benefitEnrollSchema = z.object({
  planId: z.uuid(),
  employeeId: z.uuid(),
  startedOn: isoDate,
});

export const statutoryRuleWriteSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2, "Code is required.")
      .max(20)
      .transform((value) => value.toUpperCase()),
    name: z.string().trim().min(2, "Name is required.").max(80),
    jurisdiction: z.string().trim().min(2, "Jurisdiction is required.").max(80),
    effectiveFrom: isoDate,
    method: z.enum(STATUTORY_METHODS),
    employeePercent: optionalText,
    employerPercent: optionalText,
    wageCeiling: optionalMoney,
    componentCode: optionalText,
    fixedAmount: optionalMoney,
  })
  .superRefine((value, ctx) => {
    if (value.method === "FIXED" && !value.fixedAmount) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a fixed statutory amount.",
        path: ["fixedAmount"],
      });
    }
    if (value.method !== "FIXED" && !value.employeePercent) {
      ctx.addIssue({
        code: "custom",
        message: "Enter the employee percent from the configured rule.",
        path: ["employeePercent"],
      });
    }
    if (value.method === "PERCENT_OF_COMPONENT" && !value.componentCode) {
      ctx.addIssue({
        code: "custom",
        message: "Enter the component code this rule applies to.",
        path: ["componentCode"],
      });
    }
  });

export const payrollPeriodWriteSchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100),
  month: z.coerce.number().int().min(1).max(12),
  notes: optionalText,
});

export const expenseClaimWriteSchema = z.object({
  title: z.string().trim().min(2, "Title is required.").max(120),
  incurredOn: isoDate,
  categoryId: z.uuid(),
  description: z.string().trim().min(2, "Description is required.").max(200),
  amount: moneyAmount,
  notes: optionalText,
});

export const expenseReviewSchema = z.object({
  claimId: z.uuid(),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: optionalText,
});

export const travelRequestWriteSchema = z
  .object({
    destination: z.string().trim().min(2, "Destination is required.").max(120),
    purpose: z.string().trim().min(2, "Purpose is required.").max(200),
    startDate: isoDate,
    endDate: isoDate,
    estimatedAmount: moneyAmount,
  })
  .refine((value) => value.endDate >= value.startDate, {
    message: "End date must be on or after the start date.",
    path: ["endDate"],
  });

export const travelReviewSchema = z.object({
  requestId: z.uuid(),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: optionalText,
});

export const expenseStatusSchema = z.enum(EXPENSE_CLAIM_STATUSES);
export const travelStatusSchema = z.enum(TRAVEL_REQUEST_STATUSES);
