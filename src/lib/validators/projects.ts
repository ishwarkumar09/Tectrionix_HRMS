import { z } from "zod";
import {
  COMPONENT_STATUSES,
  ESTIMATION_METHODS,
  ISSUE_LINK_TYPES,
  ISSUE_PRIORITIES,
  ISSUE_TYPES,
  PORTFOLIO_SCOPES,
  PROJECT_KEY_PATTERN,
  PROJECT_METHODOLOGIES,
  PROJECT_PRIORITIES,
  PROJECT_ROLES,
  PROJECT_STATUSES,
  PROJECT_TYPES,
  PROJECT_VISIBILITIES,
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

const optionalMinutes = z
  .string()
  .trim()
  .optional()
  .default("")
  .transform((value) => (value.length === 0 ? null : Number(value)))
  .pipe(z.number().int().min(0).max(1000000).nullable());

const optionalBudget = z
  .string()
  .trim()
  .optional()
  .default("")
  .transform((value) => (value.length === 0 ? null : value))
  .pipe(z.string().regex(/^\d+(\.\d{1,2})?$/).nullable());

export const projectWriteSchema = z.object({
  name: z.string().trim().min(1).max(80),
  key: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(z.string().regex(PROJECT_KEY_PATTERN, "Use 2–6 uppercase letters or numbers.")),
  description: optionalText,
  leadId: optionalUuid,
  status: z.enum(PROJECT_STATUSES).optional().default("ACTIVE"),
  projectType: z.enum(PROJECT_TYPES).optional().default("SOFTWARE"),
  category: optionalText,
  visibility: z.enum(PROJECT_VISIBILITIES).optional().default("MEMBERS"),
  methodology: z.enum(PROJECT_METHODOLOGIES).optional().default("SCRUM"),
  priority: z.enum(PROJECT_PRIORITIES).optional().default("MEDIUM"),
  startDate: optionalDate,
  targetEndDate: optionalDate,
  deadline: optionalDate,
  ownerId: optionalUuid,
  managerId: optionalUuid,
  productOwnerId: optionalUuid,
  scrumMasterId: optionalUuid,
  departmentId: optionalUuid,
  businessUnitId: optionalUuid,
  budget: optionalBudget,
  currency: z.string().trim().min(3).max(3).optional().default("INR"),
  plannedEffortMinutes: optionalMinutes,
  defaultSprintDays: z
    .string()
    .trim()
    .optional()
    .default("14")
    .transform((value) => (value.length === 0 ? 14 : Number(value)))
    .pipe(z.number().int().min(1).max(90)),
  estimationMethod: z.enum(ESTIMATION_METHODS).optional().default("STORY_POINTS"),
  templateId: optionalUuid,
});

export const projectLifecycleSchema = z.object({
  projectId: z.uuid(),
  status: z.enum(PROJECT_STATUSES),
});

export const portfolioQuerySchema = z.object({
  scope: z.enum(PORTFOLIO_SCOPES).optional().default("all"),
  view: z.enum(["table", "cards"]).optional().default("table"),
  q: z.string().trim().optional().default(""),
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
  remainingEstimateMinutes: optionalMinutes,
  startDate: optionalDate,
  dueDate: optionalDate,
  acceptanceCriteria: optionalText,
  definitionOfDone: optionalText,
  technicalNotes: optionalText,
  businessRequirements: optionalText,
  reproductionSteps: optionalText,
  expectedBehavior: optionalText,
  actualBehavior: optionalText,
  environment: optionalText,
  resolution: optionalText,
  resolutionNotes: optionalText,
  businessValue: z
    .string()
    .trim()
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? null : Number(value)))
    .pipe(z.number().int().min(0).max(1000).nullable()),
  risk: optionalText,
  complexity: optionalText,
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

export const projectLabelSchema = z.object({
  projectId: z.uuid(),
  name: z.string().trim().min(1).max(40),
  description: optionalText,
});

export const issueLabelSchema = z.object({
  issueId: z.uuid(),
  labelId: z.uuid(),
});

export const projectComponentSchema = z.object({
  projectId: z.uuid(),
  name: z.string().trim().min(1).max(80),
  description: optionalText,
  ownerId: optionalUuid,
  defaultAssigneeId: optionalUuid,
  leadId: optionalUuid,
  status: z.enum(COMPONENT_STATUSES).optional().default("ACTIVE"),
});

export const issueComponentSchema = z.object({
  issueId: z.uuid(),
  componentId: z.uuid(),
});

export const issueLinkSchemaNamed = z.object({
  sourceIssueId: z.uuid(),
  targetIssueId: z.uuid(),
  linkType: z.enum(ISSUE_LINK_TYPES),
});

export const issueWatchSchema = z.object({
  issueId: z.uuid(),
});

export const issueCollaboratorSchema = z.object({
  issueId: z.uuid(),
  userId: z.uuid(),
});

export const workflowTransitionSchema = z.object({
  projectId: z.uuid(),
  fromStatusId: z.uuid(),
  toStatusId: z.uuid(),
  name: optionalText,
});

export const workItemTypeSchema = z.object({
  key: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase().replaceAll(" ", "_"))
    .pipe(z.string().regex(/^[A-Z][A-Z0-9_]{1,39}$/)),
  name: z.string().trim().min(1).max(40),
  description: optionalText,
  category: z.string().trim().min(1).max(40).optional().default("STANDARD"),
  defaultPriority: z.enum(ISSUE_PRIORITIES).optional().default("MEDIUM"),
  estimationMethod: z.enum(ESTIMATION_METHODS).optional().default("STORY_POINTS"),
});
