import { z } from "zod";
import {
  ISSUE_PRIORITIES,
  ISSUE_TYPES,
  PROJECT_KEY_PATTERN,
  PROJECT_ROLES,
  WORKFLOW_CATEGORIES,
} from "@/lib/project-constants";

const optionalDate = z
  .string()
  .trim()
  .optional()
  .default("")
  .transform((value) => (value.length === 0 ? null : value))
  .pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable());

const optionalUuid = z
  .string()
  .trim()
  .optional()
  .default("")
  .transform((value) => (value.length === 0 ? undefined : value))
  .pipe(z.uuid().optional());

const optionalText = z
  .string()
  .trim()
  .optional()
  .default("")
  .transform((value) => (value.length === 0 ? null : value));

export const projectWriteSchema = z.object({
  name: z.string().trim().min(1).max(80),
  key: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(z.string().regex(PROJECT_KEY_PATTERN, "Use 2–6 uppercase letters or numbers.")),
  description: optionalText,
  leadId: optionalUuid,
});

export const projectMemberSchema = z.object({
  projectId: z.uuid(),
  userId: z.uuid(),
  role: z.enum(PROJECT_ROLES),
});

export const workflowStatusSchema = z.object({
  projectId: z.uuid(),
  name: z.string().trim().min(1).max(40),
  category: z.enum(WORKFLOW_CATEGORIES),
  color: optionalText,
});

export const issueWriteSchema = z.object({
  projectId: z.uuid(),
  title: z.string().trim().min(1).max(160),
  description: optionalText,
  type: z.enum(ISSUE_TYPES),
  priority: z.enum(ISSUE_PRIORITIES),
  statusId: optionalUuid,
  parentId: optionalUuid,
  assigneeId: optionalUuid,
  storyPoints: z
    .string()
    .trim()
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? null : Number(value)))
    .pipe(z.number().int().min(0).max(100).nullable()),
  estimateMinutes: z
    .string()
    .trim()
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? null : Number(value)))
    .pipe(z.number().int().min(0).max(100000).nullable()),
  dueDate: optionalDate,
});

const acknowledgementFlag = z
  .union([z.boolean(), z.string(), z.undefined(), z.null()])
  .optional()
  .transform((value) => value === true || value === "true" || value === "on");

export const issueUpdateSchema = issueWriteSchema.extend({
  issueId: z.uuid(),
  statusId: z.uuid(),
  acknowledgeIncompleteDescendants: acknowledgementFlag,
});

export const issueLinkSchema = z.object({
  parentId: z.uuid(),
  issueId: z.uuid(),
});

export const issueUnlinkSchema = z.object({
  issueId: z.uuid(),
});

export const issueStatusSchema = z.object({
  issueId: z.uuid(),
  statusId: z.uuid(),
  acknowledgeIncompleteDescendants: acknowledgementFlag,
});

export const issueAssigneeSchema = z.object({
  issueId: z.uuid(),
  assigneeId: optionalUuid,
});

export const issueCommentSchema = z.object({
  issueId: z.uuid(),
  body: z.string().trim().min(1).max(4000),
});

export const issueBlockerSchema = z.object({
  issueId: z.uuid(),
  isBlocked: z.boolean(),
  blockerReason: optionalText,
});

export const issueListQuerySchema = z.object({
  q: z.string().trim().optional().default(""),
  assigneeId: optionalUuid,
  priority: z
    .string()
    .trim()
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? undefined : value))
    .pipe(z.enum(ISSUE_PRIORITIES).optional()),
  type: z
    .string()
    .trim()
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? undefined : value))
    .pipe(z.enum(ISSUE_TYPES).optional()),
  statusId: optionalUuid,
  blocked: z
    .string()
    .trim()
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? undefined : value))
    .pipe(z.enum(["true", "false"]).optional()),
  dueDate: z
    .string()
    .trim()
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? undefined : value))
    .pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
  issue: optionalUuid,
});

const sprintFields = {
  projectId: z.uuid(),
  name: z.string().trim().min(1).max(80),
  goal: optionalText,
  startDate: optionalDate,
  endDate: optionalDate,
  capacityPoints: z
    .string()
    .trim()
    .optional()
    .default("40")
    .transform((value) => (value.length === 0 ? 40 : Number(value)))
    .pipe(z.number().int().min(0).max(10000)),
};

function sprintDatesAreValid(value: {
  startDate: string | null;
  endDate: string | null;
}) {
  return !value.startDate || !value.endDate || value.startDate <= value.endDate;
}

export const sprintWriteSchema = z.object(sprintFields).refine(sprintDatesAreValid, {
  message: "Sprint end date must be on or after the start date.",
});

export const sprintUpdateSchema = z
  .object({
    ...sprintFields,
    sprintId: z.uuid(),
  })
  .refine(sprintDatesAreValid, {
    message: "Sprint end date must be on or after the start date.",
  });

export const moveIssueSprintSchema = z.object({
  issueId: z.uuid(),
  sprintId: optionalUuid,
});

export const moveBoardIssueSchema = z.object({
  issueId: z.uuid(),
  statusId: z.uuid(),
  previousIssueId: optionalUuid,
  nextIssueId: optionalUuid,
  acknowledgeIncompleteDescendants: acknowledgementFlag,
});

export const boardFilterSchema = z.object({
  q: z.string().trim().optional().default(""),
  assigneeId: optionalUuid,
  priority: z
    .string()
    .trim()
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? undefined : value))
    .pipe(z.enum(ISSUE_PRIORITIES).optional()),
  type: z
    .string()
    .trim()
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? undefined : value))
    .pipe(z.enum(ISSUE_TYPES).optional()),
  blocked: z
    .string()
    .trim()
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? undefined : value))
    .pipe(z.enum(["true", "false"]).optional()),
});

export const completeSprintSchema = z.object({
  sprintId: z.uuid(),
  destination: z.enum(["backlog", "next"]),
});
