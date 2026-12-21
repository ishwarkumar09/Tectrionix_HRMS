export const PROJECT_ROLES = ["LEAD", "MEMBER", "VIEWER"] as const;
export type ProjectRole = (typeof PROJECT_ROLES)[number];

export const WORKFLOW_CATEGORIES = ["TODO", "IN_PROGRESS", "DONE"] as const;
export type WorkflowCategory = (typeof WORKFLOW_CATEGORIES)[number];

export const SPRINT_STATUSES = ["PLANNED", "ACTIVE", "COMPLETED"] as const;
export type SprintStatus = (typeof SPRINT_STATUSES)[number];

export const ISSUE_TYPES = ["EPIC", "STORY", "TASK", "BUG"] as const;
export type IssueType = (typeof ISSUE_TYPES)[number];

export const ISSUE_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
export type IssuePriority = (typeof ISSUE_PRIORITIES)[number];

export const PROJECT_KEY_PATTERN = /^[A-Z][A-Z0-9]{1,5}$/;

export const DEFAULT_WORKFLOW_STATUSES = [
  { name: "To Do", category: "TODO", orderIndex: 0, color: "#64748b" },
  { name: "In Progress", category: "IN_PROGRESS", orderIndex: 1, color: "#2563eb" },
  { name: "Done", category: "DONE", orderIndex: 2, color: "#16a34a" },
] as const;

export function formatIssueKey(projectKey: string, counter: number) {
  return `${projectKey}-${counter}`;
}

export function nextIssueRank(now = Date.now()) {
  return String(now).padStart(16, "0");
}
