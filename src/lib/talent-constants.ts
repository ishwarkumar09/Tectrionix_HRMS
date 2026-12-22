export const REVIEW_QUESTION_KINDS = ["RATING", "TEXT", "COMPETENCY"] as const;
export const PERFORMANCE_CYCLE_KINDS = [
  "ANNUAL",
  "HALF_YEARLY",
  "QUARTERLY",
  "MONTHLY",
  "CUSTOM",
] as const;
export const PERFORMANCE_CYCLE_STATUSES = ["DRAFT", "OPEN", "CLOSED"] as const;
export const PERFORMANCE_REVIEW_STATUSES = [
  "SELF_REVIEW",
  "MANAGER_REVIEW",
  "ADDITIONAL_REVIEW",
  "HR_REVIEW",
  "FINALIZED",
] as const;
export const REVIEWER_KINDS = ["PEER", "UPWARD", "PROJECT"] as const;
export const REVIEWER_STATUSES = ["PENDING", "SUBMITTED"] as const;
export const REVIEWER_ROLES = ["SELF", "MANAGER", "PEER", "UPWARD", "PROJECT", "HR"] as const;

export const OBJECTIVE_LEVELS = ["COMPANY", "DEPARTMENT", "TEAM", "INDIVIDUAL"] as const;
export const OBJECTIVE_PERIODS = ["QUARTERLY", "ANNUAL"] as const;
export const OBJECTIVE_STATUSES = [
  "DRAFT",
  "PENDING_APPROVAL",
  "ACTIVE",
  "COMPLETED",
  "CANCELLED",
] as const;
export const OBJECTIVE_VISIBILITIES = ["ORGANIZATION", "DEPARTMENT", "PRIVATE"] as const;

export const COURSE_DELIVERIES = ["ONLINE", "CLASSROOM", "INSTRUCTOR_LED"] as const;
export const COURSE_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;
export const ENROLLMENT_STATUSES = [
  "ENROLLED",
  "IN_PROGRESS",
  "COMPLETED",
  "FAILED",
] as const;

export const DEVELOPMENT_PLAN_STATUSES = ["ACTIVE", "COMPLETED", "CANCELLED"] as const;
export const DEVELOPMENT_ITEM_STATUSES = ["OPEN", "DONE"] as const;
export const SUCCESSION_READINESS = ["READY_NOW", "READY_1_YEAR", "READY_2_PLUS"] as const;
export const CRITICAL_ROLE_RISKS = ["LOW", "MEDIUM", "HIGH"] as const;

export const DEFAULT_SKILLS = [
  { name: "Communication", category: "Core" },
  { name: "Problem solving", category: "Core" },
  { name: "Collaboration", category: "Core" },
  { name: "Technical delivery", category: "Technical" },
] as const;

export const DEFAULT_COURSE_CATEGORIES = ["Compliance", "Technical", "Leadership"] as const;

export function talentStatusLabel(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function keyResultProgress(currentValue: string, targetValue: string) {
  const current = Number(currentValue);
  const target = Number(targetValue);
  if (!Number.isFinite(current) || !Number.isFinite(target) || target <= 0) {
    return "0.00";
  }
  const percent = Math.max(0, Math.min(100, (current / target) * 100));
  return percent.toFixed(2);
}

export function averageProgress(values: string[]) {
  if (values.length === 0) {
    return "0.00";
  }
  const total = values.reduce((sum, value) => sum + Number(value), 0);
  return (total / values.length).toFixed(2);
}

export function nextReviewStatus(input: {
  current: string;
  includeSelf: boolean;
  includeManager: boolean;
  pendingAdditional: number;
}) {
  if (input.current === "SELF_REVIEW") {
    return input.includeManager ? "MANAGER_REVIEW" : input.pendingAdditional > 0 ? "ADDITIONAL_REVIEW" : "HR_REVIEW";
  }
  if (input.current === "MANAGER_REVIEW") {
    return input.pendingAdditional > 0 ? "ADDITIONAL_REVIEW" : "HR_REVIEW";
  }
  if (input.current === "ADDITIONAL_REVIEW") {
    return input.pendingAdditional > 0 ? "ADDITIONAL_REVIEW" : "HR_REVIEW";
  }
  return input.current;
}
