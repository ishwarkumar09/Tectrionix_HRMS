import { z } from "zod";
import { SHIFT_CATEGORIES, WORK_MODES } from "@/lib/workforce-constants";

const optionalUuid = z
  .string()
  .trim()
  .optional()
  .default("")
  .transform((value) => (value.length === 0 ? undefined : value))
  .pipe(z.uuid().optional());

const optionalDate = z
  .string()
  .trim()
  .optional()
  .default("")
  .transform((value) => (value.length === 0 ? undefined : value))
  .pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional());

export const shiftWriteSchema = z.object({
  name: z.string().trim().min(1).max(80),
  code: z
    .string()
    .trim()
    .min(2)
    .max(12)
    .transform((value) => value.toUpperCase()),
  category: z.enum(SHIFT_CATEGORIES),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  crossesMidnight: z.boolean(),
  breakMinutes: z.coerce.number().int().min(0).max(240),
  weekOffDays: z.array(z.coerce.number().int().min(0).max(6)).max(7),
  overtimeEligible: z.boolean(),
  minStaffing: z.coerce.number().int().min(0).max(500),
});

export const shiftAssignSchema = z
  .object({
    shiftId: z.uuid(),
    employeeId: optionalUuid,
    departmentId: optionalUuid,
    effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    effectiveTo: optionalDate,
  })
  .refine((value) => Boolean(value.employeeId || value.departmentId), {
    message: "Choose an employee or a department.",
  })
  .refine((value) => !value.effectiveTo || value.effectiveTo >= value.effectiveFrom, {
    message: "Effective end date cannot be before the start date.",
  });

export const rosterAssignSchema = z.object({
  employeeId: z.uuid(),
  workDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  shiftId: z.uuid(),
  notes: z
    .string()
    .trim()
    .max(240)
    .transform((value) => (value.length === 0 ? null : value)),
});

export const shiftSwapSchema = z.object({
  targetEmployeeId: z.uuid(),
  requesterDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().trim().min(5).max(500),
});

export const overtimeSubmitSchema = z.object({
  workDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  minutes: z.coerce.number().int().min(1).max(12 * 60),
  reason: z.string().trim().min(5).max(500),
});

export const reviewSchema = z.object({
  requestId: z.uuid(),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewComment: z
    .string()
    .trim()
    .max(500)
    .transform((value) => (value.length === 0 ? null : value)),
});

export const timesheetPeriodSchema = z.object({
  periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const leaveAdjustSchema = z.object({
  employeeId: z.uuid(),
  leavePolicyId: z.uuid(),
  periodYear: z.coerce.number().int().min(2000).max(2100),
  amount: z.coerce.number().min(-366).max(366),
  description: z.string().trim().min(3).max(240),
});

export const leaveBlackoutSchema = z
  .object({
    leavePolicyId: z.uuid(),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    reason: z.string().trim().min(3).max(240),
  })
  .refine((value) => value.endDate >= value.startDate, {
    message: "Blackout end date cannot be before the start date.",
  });

export const workModeSchema = z.enum(WORK_MODES);
