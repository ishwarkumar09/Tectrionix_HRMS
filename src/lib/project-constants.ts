export const PROJECT_ROLES = [
  "LEAD",
  "PROJECT_ADMIN",
  "PROJECT_MANAGER",
  "PRODUCT_OWNER",
  "SCRUM_MASTER",
  "DEVELOPER",
  "QA_ENGINEER",
  "DESIGNER",
  "BUSINESS_ANALYST",
  "CONTRIBUTOR",
  "MEMBER",
  "VIEWER",
  "STAKEHOLDER",
] as const;
export type ProjectRole = (typeof PROJECT_ROLES)[number];

export const PROJECT_STATUSES = [
  "DRAFT",
  "PLANNING",
  "ACTIVE",
  "ON_HOLD",
  "AT_RISK",
  "COMPLETED",
  "CANCELLED",
  "ARCHIVED",
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_TYPES = [
  "SOFTWARE",
  "PRODUCT",
  "IT_OPERATIONS",
  "MARKETING",
  "BUSINESS_OPERATIONS",
  "INTERNAL",
  "CLIENT",
  "RESEARCH",
  "MAINTENANCE",
  "CUSTOM",
] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

export const PROJECT_METHODOLOGIES = ["SCRUM", "KANBAN", "WATERFALL", "HYBRID"] as const;
export type ProjectMethodology = (typeof PROJECT_METHODOLOGIES)[number];

export const PROJECT_VISIBILITIES = ["MEMBERS", "ORGANIZATION"] as const;
export type ProjectVisibility = (typeof PROJECT_VISIBILITIES)[number];

export const PROJECT_PRIORITIES = ["LOWEST", "LOW", "MEDIUM", "HIGH", "HIGHEST", "CRITICAL"] as const;
export type ProjectPriority = (typeof PROJECT_PRIORITIES)[number];

export const ESTIMATION_METHODS = ["STORY_POINTS", "HOURS", "DAYS", "ISSUE_COUNT"] as const;
export type EstimationMethod = (typeof ESTIMATION_METHODS)[number];

export const WORKFLOW_CATEGORIES = ["TODO", "IN_PROGRESS", "DONE"] as const;
export type WorkflowCategory = (typeof WORKFLOW_CATEGORIES)[number];

export const SPRINT_STATUSES = ["PLANNED", "ACTIVE", "COMPLETED", "CANCELLED"] as const;
export type SprintStatus = (typeof SPRINT_STATUSES)[number];

export const CAPACITY_AGGREGATIONS = [
  "ALL_ISSUES",
  "LEAF_ONLY",
  "PARENT_ONLY",
] as const;
export type CapacityAggregation = (typeof CAPACITY_AGGREGATIONS)[number];

export const SPRINT_SCOPE_CHANGE_TYPES = [
  "ADDED",
  "REMOVED",
  "REASSIGNED",
  "ESTIMATE_CHANGED",
] as const;
export type SprintScopeChangeType = (typeof SPRINT_SCOPE_CHANGE_TYPES)[number];

export const CAPACITY_AGGREGATION_LABELS: Record<CapacityAggregation, string> = {
  ALL_ISSUES:
    "Sums story points on every sprint issue, including parents and children. This is the historical default.",
  LEAF_ONLY: "Sums story points only on issues that have no children.",
  PARENT_ONLY: "Sums story points only on issues that have children, plus issues with no parent and no children.",
};

export const ISSUE_TYPES = [
  "EPIC",
  "STORY",
  "TASK",
  "SUBTASK",
  "BUG",
  "IMPROVEMENT",
  "FEATURE",
  "TECHNICAL_TASK",
  "RESEARCH_TASK",
  "SPIKE",
  "CHANGE_REQUEST",
  "SUPPORT_REQUEST",
  "QA_TASK",
  "TEST_CASE",
  "TEST_EXECUTION",
  "MILESTONE",
] as const;
export type IssueType = (typeof ISSUE_TYPES)[number];

export const ISSUE_PRIORITIES = [
  "LOWEST",
  "LOW",
  "MEDIUM",
  "HIGH",
  "HIGHEST",
  "URGENT",
  "CRITICAL",
] as const;
export type IssuePriority = (typeof ISSUE_PRIORITIES)[number];

export const ISSUE_LINK_TYPES = [
  "BLOCKS",
  "IS_BLOCKED_BY",
  "RELATES_TO",
  "DUPLICATES",
  "IS_DUPLICATED_BY",
  "DEPENDS_ON",
  "REQUIRED_BY",
  "CLONES",
  "IS_CLONED_BY",
  "CAUSES",
  "IS_CAUSED_BY",
  "TESTS",
  "IS_TESTED_BY",
] as const;
export type IssueLinkType = (typeof ISSUE_LINK_TYPES)[number];

export const ISSUE_LINK_INVERSES: Record<IssueLinkType, IssueLinkType> = {
  BLOCKS: "IS_BLOCKED_BY",
  IS_BLOCKED_BY: "BLOCKS",
  RELATES_TO: "RELATES_TO",
  DUPLICATES: "IS_DUPLICATED_BY",
  IS_DUPLICATED_BY: "DUPLICATES",
  DEPENDS_ON: "REQUIRED_BY",
  REQUIRED_BY: "DEPENDS_ON",
  CLONES: "IS_CLONED_BY",
  IS_CLONED_BY: "CLONES",
  CAUSES: "IS_CAUSED_BY",
  IS_CAUSED_BY: "CAUSES",
  TESTS: "IS_TESTED_BY",
  IS_TESTED_BY: "TESTS",
};

export const COMPONENT_STATUSES = ["ACTIVE", "INACTIVE"] as const;
export type ComponentStatus = (typeof COMPONENT_STATUSES)[number];

export const PORTFOLIO_SCOPES = [
  "all",
  "mine",
  "managed",
  "contributing",
  "archived",
  "completed",
  "on_hold",
  "draft",
  "favorites",
  "recent",
] as const;
export type PortfolioScope = (typeof PORTFOLIO_SCOPES)[number];

export const PROJECT_KEY_PATTERN = /^[A-Z][A-Z0-9]{1,5}$/;

export const WORK_VIEW_TYPES = [
  "list",
  "board",
  "backlog",
  "timeline",
  "gantt",
  "calendar",
  "roadmap",
  "workload",
  "dependencies",
] as const;
export type WorkViewType = (typeof WORK_VIEW_TYPES)[number];

export const SAVED_VIEW_VISIBILITIES = ["PRIVATE", "SHARED"] as const;
export type SavedViewVisibility = (typeof SAVED_VIEW_VISIBILITIES)[number];

export const DASHBOARD_WIDGETS = [
  "project_summary",
  "sprint_progress",
  "workload",
  "overdue",
  "releases",
  "milestones",
  "risks",
  "meetings",
  "time_tracking",
  "activity",
] as const;
export type DashboardWidget = (typeof DASHBOARD_WIDGETS)[number];

export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidget[] = [
  "project_summary",
  "sprint_progress",
  "overdue",
  "workload",
  "releases",
  "risks",
];

export const TIMELINE_SCALES = ["day", "week", "month", "quarter", "year"] as const;
export type TimelineScale = (typeof TIMELINE_SCALES)[number];

export const CALENDAR_MODES = ["month", "week", "day", "agenda"] as const;
export type CalendarMode = (typeof CALENDAR_MODES)[number];

export const LIST_VIEW_COLUMNS = [
  "key",
  "summary",
  "type",
  "status",
  "priority",
  "assignee",
  "reporter",
  "parent",
  "sprint",
  "storyPoints",
  "dueDate",
  "startDate",
  "updatedAt",
] as const;
export type ListViewColumn = (typeof LIST_VIEW_COLUMNS)[number];

export const DEFAULT_WORKFLOW_STATUSES = [
  { name: "To Do", category: "TODO", orderIndex: 0, color: "#64748b" },
  { name: "In Progress", category: "IN_PROGRESS", orderIndex: 1, color: "#2563eb" },
  { name: "Done", category: "DONE", orderIndex: 2, color: "#16a34a" },
] as const;

export const DEFAULT_WORK_ITEM_TYPES = [
  { key: "EPIC", name: "Epic", category: "EPIC", defaultPriority: "MEDIUM" },
  { key: "STORY", name: "Story", category: "STANDARD", defaultPriority: "MEDIUM" },
  { key: "TASK", name: "Task", category: "STANDARD", defaultPriority: "MEDIUM" },
  { key: "SUBTASK", name: "Subtask", category: "SUBTASK", defaultPriority: "MEDIUM" },
  { key: "BUG", name: "Bug", category: "STANDARD", defaultPriority: "HIGH" },
  { key: "IMPROVEMENT", name: "Improvement", category: "STANDARD", defaultPriority: "MEDIUM" },
  { key: "FEATURE", name: "Feature", category: "STANDARD", defaultPriority: "MEDIUM" },
  { key: "TECHNICAL_TASK", name: "Technical Task", category: "STANDARD", defaultPriority: "MEDIUM" },
  { key: "RESEARCH_TASK", name: "Research Task", category: "STANDARD", defaultPriority: "MEDIUM" },
  { key: "SPIKE", name: "Spike", category: "STANDARD", defaultPriority: "MEDIUM" },
  { key: "CHANGE_REQUEST", name: "Change Request", category: "STANDARD", defaultPriority: "HIGH" },
  { key: "SUPPORT_REQUEST", name: "Support Request", category: "STANDARD", defaultPriority: "MEDIUM" },
  { key: "QA_TASK", name: "QA Task", category: "STANDARD", defaultPriority: "MEDIUM" },
  { key: "TEST_CASE", name: "Test Case", category: "STANDARD", defaultPriority: "MEDIUM" },
  { key: "TEST_EXECUTION", name: "Test Execution", category: "STANDARD", defaultPriority: "MEDIUM" },
  { key: "MILESTONE", name: "Milestone", category: "STANDARD", defaultPriority: "HIGH" },
] as const;

export const DEFAULT_PROJECT_TEMPLATES = [
  {
    key: "SCRUM_SOFTWARE",
    name: "Scrum software delivery",
    description: "Software project with Scrum defaults, two-week sprints, and story points.",
    projectType: "SOFTWARE",
    methodology: "SCRUM",
    defaultSprintDays: 14,
    estimationMethod: "STORY_POINTS",
  },
  {
    key: "KANBAN_OPERATIONS",
    name: "Kanban operations",
    description: "Operations project with continuous flow and hour estimates.",
    projectType: "BUSINESS_OPERATIONS",
    methodology: "KANBAN",
    defaultSprintDays: 14,
    estimationMethod: "HOURS",
  },
  {
    key: "MARKETING_CAMPAIGN",
    name: "Marketing campaign",
    description: "Campaign project with hybrid planning and a target end date.",
    projectType: "MARKETING",
    methodology: "HYBRID",
    defaultSprintDays: 7,
    estimationMethod: "ISSUE_COUNT",
  },
] as const;

export const PROJECT_STATUS_TRANSITIONS: Record<ProjectStatus, readonly ProjectStatus[]> = {
  DRAFT: ["PLANNING", "ACTIVE", "CANCELLED", "ARCHIVED"],
  PLANNING: ["DRAFT", "ACTIVE", "ON_HOLD", "CANCELLED", "ARCHIVED"],
  ACTIVE: ["ON_HOLD", "AT_RISK", "COMPLETED", "CANCELLED", "ARCHIVED"],
  ON_HOLD: ["PLANNING", "ACTIVE", "AT_RISK", "CANCELLED", "ARCHIVED"],
  AT_RISK: ["ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED", "ARCHIVED"],
  COMPLETED: ["ACTIVE", "ARCHIVED"],
  CANCELLED: ["DRAFT", "ARCHIVED"],
  ARCHIVED: ["ACTIVE"],
};

export const MEETING_TYPES = [
  "SPRINT_PLANNING",
  "DAILY_STANDUP",
  "SPRINT_REVIEW",
  "SPRINT_RETROSPECTIVE",
  "BACKLOG_REFINEMENT",
  "PROJECT_KICKOFF",
  "PROJECT_STATUS",
  "TECHNICAL_DISCUSSION",
  "ARCHITECTURE_REVIEW",
  "CODE_REVIEW",
  "QA_REVIEW",
  "RELEASE_PLANNING",
  "STAKEHOLDER",
  "ONE_TO_ONE",
  "GENERAL",
] as const;
export type MeetingType = (typeof MEETING_TYPES)[number];

export const MEETING_STATUSES = ["SCHEDULED", "COMPLETED", "CANCELLED"] as const;
export type MeetingStatus = (typeof MEETING_STATUSES)[number];

export const MEETING_RSVP = ["PENDING", "ACCEPTED", "DECLINED", "TENTATIVE"] as const;
export type MeetingRsvp = (typeof MEETING_RSVP)[number];

export const CALENDAR_PROVIDERS = ["INTERNAL", "GOOGLE", "MICROSOFT"] as const;
export type CalendarProviderKey = (typeof CALENDAR_PROVIDERS)[number];

export const RELEASE_STATUSES = ["UNRELEASED", "IN_PROGRESS", "READY", "RELEASED", "ARCHIVED"] as const;
export type ReleaseStatus = (typeof RELEASE_STATUSES)[number];

export const MILESTONE_STATUSES = ["PLANNED", "IN_PROGRESS", "AT_RISK", "COMPLETED", "CANCELLED"] as const;
export type MilestoneStatus = (typeof MILESTONE_STATUSES)[number];

export const RISK_STATUSES = ["OPEN", "MITIGATING", "ACCEPTED", "CLOSED"] as const;
export type RiskStatus = (typeof RISK_STATUSES)[number];

export const DEPENDENCY_KINDS = ["FINISH_TO_START", "START_TO_START", "FINISH_TO_FINISH", "START_TO_FINISH"] as const;
export type DependencyKind = (typeof DEPENDENCY_KINDS)[number];

export const TEST_EXECUTION_STATUSES = ["NOT_EXECUTED", "PASS", "FAIL", "BLOCKED"] as const;
export type TestExecutionStatus = (typeof TEST_EXECUTION_STATUSES)[number];

export const INITIATIVE_STATUSES = ["PLANNED", "IN_PROGRESS", "AT_RISK", "COMPLETED", "CANCELLED"] as const;
export type InitiativeStatus = (typeof INITIATIVE_STATUSES)[number];

export const DEPLOYMENT_STATUSES = ["NOT_STARTED", "IN_PROGRESS", "DEPLOYED", "ROLLED_BACK"] as const;
export type DeploymentStatus = (typeof DEPLOYMENT_STATUSES)[number];

export function formatIssueKey(projectKey: string, counter: number) {
  return `${projectKey}-${counter}`;
}

export function nextIssueRank(now = Date.now()) {
  return String(now).padStart(16, "0");
}

export function canTransitionProjectStatus(from: ProjectStatus, to: ProjectStatus) {
  if (from === to) {
    return true;
  }
  return PROJECT_STATUS_TRANSITIONS[from].includes(to);
}
