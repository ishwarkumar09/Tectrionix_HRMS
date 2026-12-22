import { z } from "zod";
import {
  ACCRUAL_TYPES,
  HALF_DAY_PERIODS,
  HOLIDAY_SCOPES,
} from "@/lib/leave-constants";

const optionalUuid = z
  .string()
  .trim()
  .optional()
  .default("")
  .transform((value) => (value.length === 0 ? undefined : value))
  .pipe(z.uuid().optional());

export const leaveApplySchema = z
  .object({
    leaveTypeId: z.uuid(),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    isHalfDay: z.boolean(),
    halfDayPeriod: z
      .string()
      .trim()
      .transform((value) => (value.length === 0 ? null : value))
      .pipe(z.enum(HALF_DAY_PERIODS).nullable()),
    reason: z.string().trim().max(500),
  })
  .refine((value) => value.endDate >= value.startDate, {
    message: "End date cannot be before the start date.",
  })
  .refine((value) => !value.isHalfDay || value.startDate === value.endDate, {
    message: "Half-day leave must use a single date.",
  })
  .refine((value) => !value.isHalfDay || Boolean(value.halfDayPeriod), {
    message: "Choose the first or second half.",
  });

export const leaveReviewSchema = z.object({
  requestId: z.uuid(),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewComment: z
    .string()
    .trim()
    .max(500)
    .transform((value) => (value.length === 0 ? null : value)),
});

export const leaveTypeWriteSchema = z.object({
  name: z.string().trim().min(1).max(80),
  code: z
    .string()
    .trim()
    .min(2)
    .max(12)
    .transform((value) => value.toUpperCase()),
  description: z
    .string()
    .trim()
    .max(240)
    .transform((value) => (value.length === 0 ? null : value)),
  isPaid: z.boolean(),
  requiresApproval: z.boolean(),
});

export const leavePolicyWriteSchema = z.object({
  name: z.string().trim().min(1).max(80),
  leaveTypeId: z.uuid(),
  annualAllowance: z.coerce.number().min(0).max(366),
  carryForwardLimit: z.coerce.number().min(0).max(366),
  allowNegativeBalance: z.boolean(),
  halfDayAllowed: z.boolean(),
  requiresReason: z.boolean(),
  minNoticeDays: z.coerce.number().int().min(0).max(90),
  maxDurationDays: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : Number(value)))
    .pipe(z.number().min(0.5).max(366).nullable()),
  sandwichPolicy: z.boolean(),
  probationRestricted: z.boolean(),
  requiresAttachment: z.boolean(),
  approvalLevels: z.coerce.number().int().min(1).max(2),
  accrualType: z.enum(ACCRUAL_TYPES),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  effectiveTo: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : value))
    .pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()),
});

export const holidayWriteSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    holidayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    scope: z.enum(HOLIDAY_SCOPES),
    departmentId: optionalUuid,
    officeId: optionalUuid,
    isOptional: z.boolean(),
  })
  .refine((value) => value.scope !== "DEPARTMENT" || Boolean(value.departmentId), {
    message: "Choose a department for a department holiday.",
  })
  .refine((value) => value.scope !== "LOCATION" || Boolean(value.officeId), {
    message: "Choose an office for a location holiday.",
  });

export const leaveCalendarQuerySchema = z.object({
  month: z
    .string()
    .trim()
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? undefined : value))
    .pipe(z.string().regex(/^\d{4}-\d{2}$/).optional()),
  departmentId: optionalUuid,
  leaveTypeId: optionalUuid,
});
