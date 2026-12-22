import {
  ATTENDANCE_STATUS_LABELS,
  CORRECTION_STATUS_LABELS,
} from "@/lib/attendance-constants";
import {
  EMPLOYMENT_STATUSES,
  EMPLOYMENT_TYPES,
  WORK_LOCATIONS,
} from "@/lib/hrms-constants";
import { LEAVE_STATUS_LABELS } from "@/lib/leave-constants";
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

export function attendanceLabel(value: string | null | undefined) {
  return labelFrom(value, ATTENDANCE_STATUS_LABELS);
}

export function attendanceStateLabel(value: string | null | undefined) {
  switch (value) {
    case "NOT_CHECKED_IN":
      return "Not checked in";
    case "WORKING":
      return "Working";
    case "ON_BREAK":
      return "On break";
    case "CHECKED_OUT":
      return "Checked out";
    default:
      return labelFrom(value, {});
  }
}

export function correctionLabel(value: string | null | undefined) {
  return labelFrom(value, CORRECTION_STATUS_LABELS);
}

export function leaveLabel(value: string | null | undefined) {
  return labelFrom(value, LEAVE_STATUS_LABELS);
}

export function timeEntryStatusLabel(value: string | null | undefined) {
  switch (value) {
    case "RUNNING":
      return "Running";
    case "COMPLETED":
      return "Completed";
    case "VOIDED":
      return "Removed";
    default:
      return labelFrom(value, {});
  }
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

const CHECK_IN_SOURCE_LABELS: Record<string, string> = {
  WEB: "Web",
  ADMIN: "Admin",
};

const ACCRUAL_TYPE_LABELS: Record<string, string> = {
  ANNUAL: "Annual",
  MONTHLY: "Monthly",
  NONE: "None",
};

const LEAVE_TRANSACTION_LABELS: Record<string, string> = {
  ACCRUAL: "Accrual",
  USAGE: "Usage",
  REVERSAL: "Reversal",
  ADJUSTMENT: "Adjustment",
  OPENING: "Opening",
  CARRY_FORWARD: "Carry forward",
};

export function accountStatusLabel(value: string | null | undefined) {
  return labelFrom(value, ACCOUNT_STATUS_LABELS);
}

export function checkInSourceLabel(value: string | null | undefined) {
  return labelFrom(value, CHECK_IN_SOURCE_LABELS);
}

export function accrualTypeLabel(value: string | null | undefined) {
  return labelFrom(value, ACCRUAL_TYPE_LABELS);
}

export function leaveTransactionLabel(value: string | null | undefined) {
  return labelFrom(value, LEAVE_TRANSACTION_LABELS);
}

const LIFECYCLE_EVENT_LABELS: Record<string, string> = {
  JOINING: "Joining",
  PROBATION: "Probation",
  CONFIRMATION: "Confirmation",
  PROMOTION: "Promotion",
  DEPARTMENT_TRANSFER: "Department transfer",
  DESIGNATION_CHANGE: "Designation change",
  MANAGER_CHANGE: "Manager change",
  LOCATION_CHANGE: "Location change",
  EMPLOYMENT_TYPE_CHANGE: "Employment type change",
  STATUS_CHANGE: "Status change",
  RESIGNATION: "Resignation",
  TERMINATION: "Termination",
  REJOINING: "Rejoining",
};

const DOCUMENT_CATEGORY_LABELS: Record<string, string> = {
  EMPLOYMENT_CONTRACT: "Employment contract",
  OFFER_LETTER: "Offer letter",
  IDENTITY: "Identity document",
  EDUCATION: "Educational certificate",
  EXPERIENCE: "Experience letter",
  TAX: "Tax document",
  POLICY: "Policy acknowledgment",
  OTHER: "Other",
};

const GENDER_LABELS: Record<string, string> = {
  FEMALE: "Female",
  MALE: "Male",
  NON_BINARY: "Non-binary",
  PREFER_NOT_TO_SAY: "Prefer not to say",
};

export function lifecycleEventLabel(value: string | null | undefined) {
  return labelFrom(value, LIFECYCLE_EVENT_LABELS);
}

export function documentCategoryLabel(value: string | null | undefined) {
  return labelFrom(value, DOCUMENT_CATEGORY_LABELS);
}

export function genderLabel(value: string | null | undefined) {
  return labelFrom(value, GENDER_LABELS);
}

const PROFILE_CORRECTION_FIELD_LABELS: Record<string, string> = {
  firstName: "First name",
  lastName: "Last name",
  phone: "Phone",
  personalEmail: "Personal email",
  dateOfBirth: "Date of birth",
  address: "Address",
};

export function profileCorrectionFieldLabel(value: string | null | undefined) {
  return labelFrom(value, PROFILE_CORRECTION_FIELD_LABELS);
}
