import { z } from "zod";
import {
  DATE_FORMAT_OPTIONS,
  isSupportedTimeZone,
} from "@/lib/organization-format";

export const organizationSettingsSchema = z.object({
  organizationName: z
    .string()
    .trim()
    .min(2, "Organization name must be at least 2 characters.")
    .max(80, "Organization name must be 80 characters or fewer."),
  timezone: z
    .string()
    .trim()
    .refine(isSupportedTimeZone, "Choose a valid IANA timezone."),
  dateFormat: z.enum(DATE_FORMAT_OPTIONS),
  weekStartsOn: z.coerce
    .number()
    .int()
    .min(0)
    .max(6),
  auditRetentionDays: z.coerce.number().int().min(30).max(3650).default(2555),
  documentRetentionDays: z.coerce.number().int().min(30).max(3650).default(2555),
});

export type OrganizationSettingsInput = z.infer<
  typeof organizationSettingsSchema
>;
