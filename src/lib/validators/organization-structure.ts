import { z } from "zod";

const optionalUuid = z
  .string()
  .trim()
  .transform((value) => (value.length === 0 ? null : value))
  .pipe(z.uuid().nullable());

export const namedCodeSchema = z.object({
  name: z.string().trim().min(2).max(80),
  code: z
    .string()
    .trim()
    .min(2)
    .max(20)
    .regex(/^[A-Za-z0-9-]+$/, "Use letters, numbers, or hyphens.")
    .transform((value) => value.toUpperCase()),
});

export const legalEntitySchema = namedCodeSchema.extend({
  country: z.string().trim().min(2).max(8).default("IN"),
});

export const officeSchema = namedCodeSchema.extend({
  legalEntityId: optionalUuid,
  city: z
    .string()
    .trim()
    .max(80)
    .transform((value) => (value.length === 0 ? null : value)),
  country: z
    .string()
    .trim()
    .max(80)
    .transform((value) => (value.length === 0 ? null : value)),
  timezone: z
    .string()
    .trim()
    .max(80)
    .transform((value) => (value.length === 0 ? null : value)),
});

export const rankedCodeSchema = namedCodeSchema.extend({
  rank: z.coerce.number().int().min(1).max(100),
});

export const orgTeamSchema = z.object({
  name: z.string().trim().min(2).max(80),
  departmentId: optionalUuid,
  leadEmployeeId: optionalUuid,
});
