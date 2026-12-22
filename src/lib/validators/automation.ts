import { z } from "zod";
import {
  IMPORT_KINDS,
  NOTIFICATION_CATEGORIES,
  REPORT_FORMATS,
  REPORT_SOURCES,
  SCHEDULE_CADENCES,
  WORKFLOW_ACTIONS,
  WORKFLOW_STATUSES,
  WORKFLOW_TRIGGERS,
} from "@/lib/automation-constants";

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : null));

export const workflowWriteSchema = z.object({
  name: z.string().trim().min(2, "Enter a workflow name."),
  description: optionalText,
  trigger: z.enum(WORKFLOW_TRIGGERS.map((item) => item.key) as [string, ...string[]]),
  conditionField: optionalText,
  conditionOp: z.enum(["eq", "neq", "contains"]).optional().default("eq"),
  conditionValue: optionalText,
  actionKey: z.enum(WORKFLOW_ACTIONS.map((item) => item.key) as [string, ...string[]]),
  actionMessage: z.string().trim().min(2, "Enter an action message."),
  actionParam: optionalText,
  projectId: z
    .string()
    .uuid()
    .optional()
    .or(z.literal(""))
    .transform((value) => (value ? value : null)),
  approvalLevels: z.coerce.number().int().min(0).max(5).default(0),
  delayHours: z.coerce.number().int().min(0).max(168).default(0),
});

export const workflowStatusSchema = z.object({
  workflowId: z.string().uuid(),
  status: z.enum(WORKFLOW_STATUSES),
});

export const approvalDecisionSchema = z.object({
  requestId: z.string().uuid(),
  decision: z.enum(["APPROVED", "REJECTED"]),
  comment: optionalText,
});

export const savedReportWriteSchema = z.object({
  name: z.string().trim().min(2, "Enter a report name."),
  source: z.enum(REPORT_SOURCES),
  fields: z.string().trim().min(1, "Select at least one field."),
  filterField: optionalText,
  filterValue: optionalText,
  groupBy: optionalText,
  sortBy: optionalText,
  sortDir: z.enum(["asc", "desc"]).default("asc"),
  shared: z.boolean().default(false),
});

export const scheduledReportWriteSchema = z.object({
  savedReportId: z.string().uuid(),
  cadence: z.enum(SCHEDULE_CADENCES),
  format: z.enum(REPORT_FORMATS),
});

export const notificationPreferenceSchema = z.object({
  category: z.enum(NOTIFICATION_CATEGORIES),
  inApp: z.boolean(),
  email: z.boolean(),
  push: z.boolean(),
});

export const assistantAskSchema = z.object({
  threadId: z.string().uuid().optional(),
  question: z.string().trim().min(2, "Enter a question."),
});

export const webhookWriteSchema = z.object({
  name: z.string().trim().min(2, "Enter a webhook name."),
  url: z.string().trim().url("Enter a valid webhook URL."),
  events: z.string().trim().min(2, "Enter at least one event."),
});

export const importPreviewSchema = z.object({
  kind: z.enum(IMPORT_KINDS),
});
