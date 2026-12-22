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
  CAPACITY_AGGREGATIONS,
  LIST_VIEW_COLUMNS,
  SAVED_VIEW_VISIBILITIES,
  WORK_VIEW_TYPES,
  WORKFLOW_CATEGORIES,
  MEETING_TYPES,
  MEETING_RSVP,
  CALENDAR_PROVIDERS,
  RELEASE_STATUSES,
  MILESTONE_STATUSES,
  RISK_STATUSES,
  DEPENDENCY_KINDS,
  TEST_EXECUTION_STATUSES,
  INITIATIVE_STATUSES,
  DEPLOYMENT_STATUSES,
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
  capacityAggregation: z.enum(CAPACITY_AGGREGATIONS).optional().default("ALL_ISSUES"),
  dailyHours: z
    .string()
    .trim()
    .optional()
    .default("8")
    .transform((value) => (value.length === 0 ? 8 : Number(value)))
    .pipe(z.number().int().min(1).max(24)),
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
  parentId: optionalUuid,
});

export const editIssueCommentSchema = z.object({
  commentId: z.uuid(),
  body: z.string().trim().min(1).max(4000),
});

export const commentReactionSchema = z.object({
  commentId: z.uuid(),
  emoji: z.string().trim().min(1).max(8),
});

export const projectChannelSchema = z.object({
  projectId: z.uuid(),
  name: z.string().trim().min(1).max(80),
  description: optionalText,
  visibility: z.enum(["PUBLIC", "PRIVATE"]).optional().default("PUBLIC"),
});

export const channelMessageSchema = z.object({
  channelId: z.uuid(),
  body: z.string().trim().min(1).max(4000),
  parentId: optionalUuid,
});

export const dmConversationSchema = z.object({
  userId: z.uuid(),
});

export const dmMessageSchema = z.object({
  conversationId: z.uuid(),
  body: z.string().trim().min(1).max(4000),
});

export const projectAnnouncementSchema = z.object({
  projectId: z.uuid(),
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(4000),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional().default("MEDIUM"),
  pinned: z.string().optional().default(""),
  requiresAck: z.string().optional().default(""),
});

export const meetingWriteSchema = z.object({
  projectId: z.uuid(),
  sprintId: optionalUuid,
  title: z.string().trim().min(1).max(160),
  description: optionalText,
  meetingType: z.enum(MEETING_TYPES).optional().default("GENERAL"),
  startsAt: z.string().trim().min(1),
  endsAt: z.string().trim().min(1),
  timezone: z.string().trim().min(1).max(80).optional().default("UTC"),
  location: optionalText,
  provider: z.enum(CALENDAR_PROVIDERS).optional().default("INTERNAL"),
  agenda: optionalText,
  attendeeIds: z.string().optional().default(""),
  createConference: z.string().optional().default(""),
  confirmBusy: z.string().optional().default(""),
  confirmUnknown: z.string().optional().default(""),
  meetingUrl: optionalText,
});

export const meetingStatusSchema = z.object({
  meetingId: z.uuid(),
  status: z.enum(["COMPLETED", "CANCELLED"]),
});

export const meetingUpdateSchema = meetingWriteSchema.extend({
  meetingId: z.uuid(),
});

export const convertMeetingActionItemSchema = z.object({
  actionItemId: z.uuid(),
});

export const meetingNotesSchema = z.object({
  meetingId: z.uuid(),
  discussion: optionalText,
  decisions: optionalText,
  blockers: optionalText,
});

export const meetingActionItemSchema = z.object({
  meetingId: z.uuid(),
  title: z.string().trim().min(1).max(160),
  ownerId: optionalUuid,
  dueDate: optionalDate,
});

export const meetingRsvpSchema = z.object({
  meetingId: z.uuid(),
  rsvp: z.enum(MEETING_RSVP),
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
  description: optionalText,
  ownerId: optionalUuid,
  durationDays: z
    .string()
    .trim()
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? null : Number(value)))
    .pipe(z.number().int().min(1).max(90).nullable()),
  estimationMethod: z.enum(ESTIMATION_METHODS).optional().default("STORY_POINTS"),
  planningNotes: optionalText,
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
  destination: z.enum(["backlog", "next", "sprint"]),
  destinationSprintId: optionalUuid,
});

export const bulkMoveIssuesSchema = z.object({
  projectId: z.uuid(),
  issueIds: z.array(z.uuid()).min(1).max(100),
  sprintId: optionalUuid,
  reason: optionalText,
});

export const boardWipLimitSchema = z.object({
  projectId: z.uuid(),
  statusId: z.uuid(),
  wipLimit: z
    .string()
    .trim()
    .transform((value) => Number(value))
    .pipe(z.number().int().min(0).max(500)),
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

export const issueLinkSchemaNamed = z
  .object({
    sourceIssueId: z.uuid(),
    targetIssueId: optionalUuid,
    targetIssueKey: z.string().trim().optional().default(""),
    linkType: z.enum(ISSUE_LINK_TYPES),
    dependencyKind: z.enum(DEPENDENCY_KINDS).optional().default("FINISH_TO_START"),
    blockerReason: optionalText,
  })
  .refine((value) => Boolean(value.targetIssueId) || value.targetIssueKey.length > 0, {
    message: "Select an issue or enter an issue key.",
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

export const savedViewSchema = z.object({
  projectId: z.uuid(),
  name: z.string().trim().min(1).max(80),
  viewType: z.enum(WORK_VIEW_TYPES),
  visibility: z.enum(SAVED_VIEW_VISIBILITIES).optional().default("PRIVATE"),
  queryConfig: z.string().optional().default("{}"),
  columns: z.string().optional().default(LIST_VIEW_COLUMNS.join(",")),
  sort: optionalText,
  description: optionalText,
});

export const dashboardWriteSchema = z.object({
  projectId: z.uuid(),
  name: z.string().trim().min(1).max(80),
  visibility: z.enum(SAVED_VIEW_VISIBILITIES).optional().default("PRIVATE"),
  widgets: z.string().trim().min(1, "Select at least one widget."),
});

export const dashboardDeleteSchema = z.object({
  dashboardId: z.uuid(),
  projectId: z.uuid(),
});

export const deleteSavedViewSchema = z.object({
  viewId: z.uuid(),
  projectId: z.uuid(),
});

export const issueScheduleSchema = z.object({
  issueId: z.uuid(),
  startDate: optionalDate,
  dueDate: optionalDate,
});

export const releaseWriteSchema = z.object({
  projectId: z.uuid(),
  name: z.string().trim().min(1).max(120),
  version: z.string().trim().min(1).max(40),
  description: optionalText,
  ownerId: optionalUuid,
  startDate: optionalDate,
  releaseDate: optionalDate,
  status: z.enum(RELEASE_STATUSES).optional().default("UNRELEASED"),
  notes: optionalText,
  deploymentStatus: z.enum(DEPLOYMENT_STATUSES).optional().default("NOT_STARTED"),
});

export const releaseIssueSchema = z.object({
  releaseId: z.uuid(),
  issueId: z.uuid(),
});

export const releaseChecklistSchema = z.object({
  releaseId: z.uuid(),
  label: z.string().trim().min(1).max(160),
});

export const milestoneWriteSchema = z.object({
  projectId: z.uuid(),
  name: z.string().trim().min(1).max(120),
  description: optionalText,
  ownerId: optionalUuid,
  dueDate: optionalDate,
  completionCriteria: optionalText,
  status: z.enum(MILESTONE_STATUSES).optional().default("PLANNED"),
  risk: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional().default("MEDIUM"),
  sprintId: optionalUuid,
  releaseId: optionalUuid,
});

export const milestoneIssueSchema = z.object({
  milestoneId: z.uuid(),
  issueId: z.uuid(),
});

export const riskWriteSchema = z.object({
  projectId: z.uuid(),
  title: z.string().trim().min(1).max(160),
  description: optionalText,
  category: z.string().trim().min(1).max(40).optional().default("DELIVERY"),
  probability: z.coerce.number().int().min(1).max(5).optional().default(3),
  impact: z.coerce.number().int().min(1).max(5).optional().default(3),
  ownerId: optionalUuid,
  mitigationPlan: optionalText,
  dueDate: optionalDate,
  status: z.enum(RISK_STATUSES).optional().default("OPEN"),
  linkedIssueId: optionalUuid,
});

export const decisionWriteSchema = z.object({
  projectId: z.uuid(),
  title: z.string().trim().min(1).max(160),
  context: optionalText,
  optionsConsidered: optionalText,
  selectedDecision: optionalText,
  ownerId: optionalUuid,
  decisionDate: optionalDate,
  relatedIssueId: optionalUuid,
});

export const testSuiteWriteSchema = z.object({
  projectId: z.uuid(),
  name: z.string().trim().min(1).max(120),
  description: optionalText,
});

export const testCaseWriteSchema = z.object({
  projectId: z.uuid(),
  suiteId: optionalUuid,
  title: z.string().trim().min(1).max(160),
  description: optionalText,
  preconditions: optionalText,
  steps: optionalText,
  expectedResults: optionalText,
  priority: z.enum(ISSUE_PRIORITIES).optional().default("MEDIUM"),
  ownerId: optionalUuid,
  linkedIssueId: optionalUuid,
  environment: optionalText,
});

export const testRunWriteSchema = z.object({
  projectId: z.uuid(),
  releaseId: optionalUuid,
  name: z.string().trim().min(1).max(120),
});

export const testExecutionWriteSchema = z.object({
  executionId: z.uuid(),
  status: z.enum(TEST_EXECUTION_STATUSES),
  actualResults: optionalText,
});

export const initiativeWriteSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: optionalText,
  ownerId: optionalUuid,
  businessValue: z
    .string()
    .trim()
    .optional()
    .default("")
    .transform((value) => (value.length === 0 ? null : Number(value)))
    .pipe(z.number().int().min(0).max(100000).nullable()),
  startDate: optionalDate,
  targetDate: optionalDate,
  status: z.enum(INITIATIVE_STATUSES).optional().default("PLANNED"),
  projectId: z.uuid(),
});

export const initiativeEpicSchema = z.object({
  initiativeId: z.uuid(),
  issueId: z.uuid(),
});
