import { z } from "zod";
import { BREAK_TYPES } from "@/lib/attendance-break-policy";
import { ATTENDANCE_STATUSES } from "@/lib/attendance-constants";
import { isSupportedTimeZone } from "@/lib/organization-format";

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

export const startBreakSchema = z.object({
  breakType: z.enum(BREAK_TYPES),
});

export const attendanceListQuerySchema = z.object({
  q: z.string().trim().max(80).optional().default(""),
  departmentId: optionalUuid,
  employeeId: optionalUuid,
  status: z
    .string()
    .trim()
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? undefined : value))
    .pipe(z.enum(ATTENDANCE_STATUSES).optional()),
  date: optionalDate,
  from: optionalDate,
  to: optionalDate,
  month: z
    .string()
    .trim()
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? undefined : value))
    .pipe(z.string().regex(/^\d{4}-\d{2}$/).optional()),
  page: z.coerce.number().int().min(1).optional().default(1),
});

export const correctionSubmitSchema = z
  .object({
    workDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid work date."),
    checkInTime: z
      .string()
      .trim()
      .transform((value) => (value.length === 0 ? null : value))
      .pipe(z.string().regex(/^\d{2}:\d{2}$/).nullable()),
    checkOutTime: z
      .string()
      .trim()
      .transform((value) => (value.length === 0 ? null : value))
      .pipe(z.string().regex(/^\d{2}:\d{2}$/).nullable()),
    reason: z.string().trim().min(5, "Enter a reason of at least 5 characters.").max(500),
  })
  .refine((value) => value.checkInTime || value.checkOutTime, {
    message: "Enter a requested check-in time, check-out time, or both.",
  });

export const correctionReviewSchema = z.object({
  requestId: z.uuid(),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewComment: z
    .string()
    .trim()
    .max(500)
    .transform((value) => (value.length === 0 ? null : value)),
});

export const attendancePolicyWriteSchema = z.object({
  name: z.string().trim().min(1, "Policy name is required.").max(80),
  timezone: z
    .string()
    .trim()
    .refine((value) => isSupportedTimeZone(value), "Choose a valid timezone."),
  workStartTime: z.string().regex(/^\d{2}:\d{2}$/, "Enter a valid start time."),
  workEndTime: z.string().regex(/^\d{2}:\d{2}$/, "Enter a valid end time."),
  gracePeriodMinutes: z.coerce.number().int().min(0).max(240),
  requiredWorkMinutes: z.coerce.number().int().min(1).max(24 * 60),
  halfDayThresholdMinutes: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : Number(value)))
    .pipe(z.number().int().min(1).max(24 * 60).nullable()),
  weekOffDays: z.array(z.coerce.number().int().min(0).max(6)).max(7),
  requireEndBreakBeforeCheckout: z.boolean(),
  unpaidBreakTypes: z.array(z.enum(BREAK_TYPES)).min(1),
  maxBreakMinutes: z
    .string()
    .trim()
    .transform((value) => (value.length === 0 ? null : Number(value)))
    .pipe(z.number().int().min(1).max(24 * 60).nullable()),
  allowRemoteAttendance: z.boolean(),
  overtimeEnabled: z.boolean(),
  overtimeAfterMinutes: z.coerce.number().int().min(0).max(240),
  minOvertimeMinutes: z.coerce.number().int().min(0).max(240),
  overtimeRequiresApproval: z.boolean(),
  flexibleSchedule: z.boolean(),
  crossesMidnight: z.boolean(),
  correctionApprovalLevels: z.coerce.number().int().min(1).max(2),
  requireCorrectionAttachment: z.boolean(),
  allowedIpCidrs: z.array(z.string().trim().min(1).max(64)).max(20),
  isDefault: z.boolean(),
});

export const attendancePolicyAssignSchema = z
  .object({
    policyId: z.uuid(),
    employeeId: optionalUuid,
    departmentId: optionalUuid,
    effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    effectiveTo: optionalDate,
  })
  .refine((value) => Boolean(value.employeeId || value.departmentId), {
    message: "Choose an employee or a department.",
  })
  .refine(
    (value) => !value.effectiveTo || value.effectiveTo >= value.effectiveFrom,
    { message: "Effective end date cannot be before the start date." },
  );
