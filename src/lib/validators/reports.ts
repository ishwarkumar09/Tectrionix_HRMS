import { z } from "zod";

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

export const REPORT_KEYS = [
  "headcount",
  "attendance",
  "monthly-attendance",
  "late-early",
  "leave",
  "issues",
  "blocked-overdue",
  "workload",
  "velocity",
  "time",
  "estimate",
] as const;

export const reportQuerySchema = z.object({
  from: optionalDate,
  to: optionalDate,
  departmentId: optionalUuid,
  projectId: optionalUuid,
  page: z
    .string()
    .optional()
    .default("1")
    .transform((value) => Number(value) || 1),
  report: z.enum(REPORT_KEYS).optional().default("headcount"),
});
