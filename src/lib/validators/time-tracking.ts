import { z } from "zod";
import { MAX_MANUAL_DURATION_MINUTES } from "@/lib/time-tracking";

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

export const startTimerSchema = z.object({
  issueId: z.uuid(),
  description: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? null : value)),
});

export const stopTimerSchema = z.object({
  description: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? null : value)),
});

export const switchTimerSchema = z.object({
  issueId: z.uuid(),
  description: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? null : value)),
});

export const manualTimeEntrySchema = z.object({
  issueId: z.uuid(),
  workDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  durationMinutes: z
    .string()
    .trim()
    .transform((value) => Number(value))
    .pipe(z.number().int().min(1).max(MAX_MANUAL_DURATION_MINUTES)),
  description: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? null : value)),
});

export const updateTimeEntrySchema = z.object({
  entryId: z.uuid(),
  durationMinutes: z
    .string()
    .trim()
    .transform((value) => Number(value))
    .pipe(z.number().int().min(1).max(MAX_MANUAL_DURATION_MINUTES)),
  description: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? null : value)),
});

export const timeReportQuerySchema = z.object({
  employeeId: optionalUuid,
  projectId: optionalUuid,
  issueId: optionalUuid,
  from: optionalDate,
  to: optionalDate,
});
