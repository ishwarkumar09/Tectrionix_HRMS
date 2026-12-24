import {
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_TYPES,
  WORK_LOCATIONS,
} from "@/lib/hrms-constants";
import {
  ISSUE_PRIORITIES,
  ISSUE_TYPES,
  PROJECT_ROLES,
  SPRINT_STATUSES,
  WORKFLOW_CATEGORIES,
} from "@/lib/project-constants";

const EMPLOYMENT_STATUS_LABELS: Record<(typeof EMPLOYMENT_STATUSES)[number], string> = {
  ACTIVE: "Active",
  ON_LEAVE: "On leave",
  INACTIVE: "Inactive",
  RESIGNED: "Resigned",
  TERMINATED: "Terminated",
};

const EMPLOYMENT_TYPE_LABELS: Record<(typeof EMPLOYMENT_TYPES)[number], string> = {
  FULL_TIME: "Full time",
  PART_TIME: "Part time",
  CONTRACT: "Contract",
  INTERN: "Intern",
};

const WORK_LOCATION_LABELS: Record<(typeof WORK_LOCATIONS)[number], string> = {
  OFFICE: "Office",
  REMOTE: "Remote",
  HYBRID: "Hybrid",
  OTHER: "Other",
};

const ISSUE_TYPE_LABELS: Record<(typeof ISSUE_TYPES)[number], string> = {
  EPIC: "Epic",
  STORY: "Story",
  TASK: "Task",
  SUBTASK: "Subtask",
  BUG: "Bug",
  IMPROVEMENT: "Improvement",
  FEATURE: "Feature",
  TECHNICAL_TASK: "Technical task",
  RESEARCH_TASK: "Research task",
  SPIKE: "Spike",
  CHANGE_REQUEST: "Change request",
  SUPPORT_REQUEST: "Support request",
  QA_TASK: "QA task",
  TEST_CASE: "Test case",
  TEST_EXECUTION: "Test execution",
  MILESTONE: "Milestone",
};

const ISSUE_PRIORITY_LABELS: Record<(typeof ISSUE_PRIORITIES)[number], string> = {
  LOWEST: "Lowest",
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  HIGHEST: "Highest",
  URGENT: "Urgent",
  CRITICAL: "Critical",
};

const PROJECT_ROLE_LABELS: Record<(typeof PROJECT_ROLES)[number], string> = {
  LEAD: "Lead",
  PROJECT_ADMIN: "Project administrator",
  PROJECT_MANAGER: "Project manager",
  PRODUCT_OWNER: "Product owner",
  SCRUM_MASTER: "Scrum master",
  DEVELOPER: "Developer",
  QA_ENGINEER: "QA engineer",
  DESIGNER: "Designer",
  BUSINESS_ANALYST: "Business analyst",
  CONTRIBUTOR: "Contributor",
  MEMBER: "Member",
  VIEWER: "Viewer",
  STAKEHOLDER: "Stakeholder",
};

const SPRINT_STATUS_LABELS: Record<(typeof SPRINT_STATUSES)[number], string> = {
  PLANNED: "Planned",
  ACTIVE: "Active",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

const WORKFLOW_CATEGORY_LABELS: Record<(typeof WORKFLOW_CATEGORIES)[number], string> = {
  TODO: "To do",
  IN_PROGRESS: "In progress",
  DONE: "Done",
};

function labelFrom(
  value: string | null | undefined,
  map: Record<string, string>,
) {
  if (!value) {
    return "Not available";
  }
  return map[value] ?? value.replaceAll("_", " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
}

export function employmentStatusLabel(value: string | null | undefined) {
  return labelFrom(value, EMPLOYMENT_STATUS_LABELS);
}

export function employmentTypeLabel(value: string | null | undefined) {
  return labelFrom(value, EMPLOYMENT_TYPE_LABELS);
}

export function workLocationLabel(value: string | null | undefined) {
  return labelFrom(value, WORK_LOCATION_LABELS);
}

export function issueTypeLabel(value: string | null | undefined) {
  return labelFrom(value, ISSUE_TYPE_LABELS);
}

export function issuePriorityLabel(value: string | null | undefined) {
  return labelFrom(value, ISSUE_PRIORITY_LABELS);
}

export function projectRoleLabel(value: string | null | undefined) {
  return labelFrom(value, PROJECT_ROLE_LABELS);
}

export function projectStatusLabel(value: string | null | undefined) {
  return labelFrom(value, {
    DRAFT: "Draft",
    PLANNING: "Planning",
    ACTIVE: "Active",
    ON_HOLD: "On hold",
    AT_RISK: "At risk",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
    ARCHIVED: "Archived",
  });
}

export function projectTypeLabel(value: string | null | undefined) {
  return labelFrom(value, {
    SOFTWARE: "Software development",
    PRODUCT: "Product development",
    IT_OPERATIONS: "IT operations",
    MARKETING: "Marketing",
    BUSINESS_OPERATIONS: "Business operations",
    INTERNAL: "Internal project",
    CLIENT: "Client project",
    RESEARCH: "Research and development",
    MAINTENANCE: "Maintenance",
    CUSTOM: "Custom",
  });
}

export function issueLinkTypeLabel(value: string | null | undefined) {
  return labelFrom(value, {
    BLOCKS: "Blocks",
    IS_BLOCKED_BY: "Is blocked by",
    RELATES_TO: "Relates to",
    DUPLICATES: "Duplicates",
    IS_DUPLICATED_BY: "Is duplicated by",
    DEPENDS_ON: "Depends on",
    REQUIRED_BY: "Required by",
    CLONES: "Clones",
    IS_CLONED_BY: "Is cloned by",
    CAUSES: "Causes",
    IS_CAUSED_BY: "Is caused by",
    TESTS: "Tests",
    IS_TESTED_BY: "Is tested by",
  });
}

export function sprintStatusLabel(value: string | null | undefined) {
  return labelFrom(value, SPRINT_STATUS_LABELS);
}

export function workflowCategoryLabel(value: string | null | undefined) {
  return labelFrom(value, WORKFLOW_CATEGORY_LABELS);
}

export function activeLabel(isActive: boolean) {
  return isActive ? "Active" : "Inactive";
}

const ACCOUNT_STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Active",
  INACTIVE: "Inactive",
  SUSPENDED: "Suspended",
  TERMINATED: "Terminated",
};

export function accountStatusLabel(value: string | null | undefined) {
  return labelFrom(value, ACCOUNT_STATUS_LABELS);
}
