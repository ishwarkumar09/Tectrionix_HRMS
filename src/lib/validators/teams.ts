import { z } from "zod";
import { TEAM_MEMBER_ROLES } from "@/lib/team-hierarchy";

const optionalUuid = z
  .string()
  .trim()
  .optional()
  .default("")
  .transform((value) => (value.length === 0 ? null : value))
  .pipe(z.uuid().nullable());

const optionalText = z
  .string()
  .trim()
  .optional()
  .default("")
  .transform((value) => (value.length === 0 ? null : value));

export const teamWriteSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: optionalText,
  parentTeamId: optionalUuid,
  leadEmployeeId: optionalUuid,
});

export const teamUpdateSchema = teamWriteSchema.extend({
  teamId: z.uuid(),
});

export const teamMemberSchema = z.object({
  teamId: z.uuid(),
  employeeId: z.uuid(),
  role: z.enum(TEAM_MEMBER_ROLES).default("MEMBER"),
});

export const memberReportingSchema = z.object({
  employeeId: z.uuid(),
  managerId: optionalUuid,
});
