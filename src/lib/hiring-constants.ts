export const REQUISITION_STATUSES = [
  "DRAFT",
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CLOSED",
] as const;

export const POSTING_STATUSES = ["DRAFT", "OPEN", "CLOSED"] as const;

export const APPLICATION_STAGES = [
  "APPLIED",
  "SCREENING",
  "INTERVIEW",
  "OFFER",
  "HIRED",
  "REJECTED",
  "WITHDRAWN",
] as const;

export const INTERVIEW_MODES = ["ONSITE", "VIDEO", "PHONE"] as const;

export const INTERVIEW_STATUSES = ["SCHEDULED", "COMPLETED", "CANCELLED"] as const;

export const INTERVIEW_RECOMMENDATIONS = [
  "STRONG_YES",
  "YES",
  "NO",
  "STRONG_NO",
] as const;

export const OFFER_STATUSES = [
  "DRAFT",
  "SENT",
  "ACCEPTED",
  "DECLINED",
  "WITHDRAWN",
] as const;

export const ONBOARDING_OWNER_ROLES = ["HR", "MANAGER", "EMPLOYEE", "IT"] as const;

export const ONBOARDING_CASE_STATUSES = [
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
] as const;

export const ONBOARDING_TASK_STATUSES = ["PENDING", "DONE", "SKIPPED"] as const;

export const PROBATION_RECOMMENDATIONS = ["CONFIRM", "EXTEND", "TERMINATE"] as const;

export const PROBATION_REVIEW_STATUSES = [
  "SUBMITTED",
  "APPROVED",
  "REJECTED",
] as const;

export const EXIT_KINDS = ["RESIGNATION", "TERMINATION"] as const;

export const EXIT_STATUSES = [
  "PENDING_MANAGER",
  "PENDING_HR",
  "CLEARANCE",
  "COMPLETED",
  "REJECTED",
  "CANCELLED",
] as const;

export const CLEARANCE_STATUSES = ["PENDING", "CLEARED", "WAIVED"] as const;

export type RequisitionStatus = (typeof REQUISITION_STATUSES)[number];
export type PostingStatus = (typeof POSTING_STATUSES)[number];
export type ApplicationStage = (typeof APPLICATION_STAGES)[number];
export type InterviewMode = (typeof INTERVIEW_MODES)[number];
export type InterviewStatus = (typeof INTERVIEW_STATUSES)[number];
export type InterviewRecommendation = (typeof INTERVIEW_RECOMMENDATIONS)[number];
export type OfferStatus = (typeof OFFER_STATUSES)[number];
export type OnboardingOwnerRole = (typeof ONBOARDING_OWNER_ROLES)[number];
export type OnboardingCaseStatus = (typeof ONBOARDING_CASE_STATUSES)[number];
export type OnboardingTaskStatus = (typeof ONBOARDING_TASK_STATUSES)[number];
export type ProbationRecommendation = (typeof PROBATION_RECOMMENDATIONS)[number];
export type ProbationReviewStatus = (typeof PROBATION_REVIEW_STATUSES)[number];
export type ExitKind = (typeof EXIT_KINDS)[number];
export type ExitStatus = (typeof EXIT_STATUSES)[number];
export type ClearanceStatus = (typeof CLEARANCE_STATUSES)[number];

const STAGE_TRANSITIONS: Record<ApplicationStage, ApplicationStage[]> = {
  APPLIED: ["SCREENING", "REJECTED", "WITHDRAWN"],
  SCREENING: ["INTERVIEW", "REJECTED", "WITHDRAWN"],
  INTERVIEW: ["OFFER", "REJECTED", "WITHDRAWN"],
  OFFER: ["HIRED", "REJECTED", "WITHDRAWN"],
  HIRED: [],
  REJECTED: [],
  WITHDRAWN: [],
};

export function canAdvanceApplicationStage(
  from: ApplicationStage,
  to: ApplicationStage,
) {
  return STAGE_TRANSITIONS[from].includes(to);
}

export function addDays(isoDate: string, days: number) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function addMonths(isoDate: string, months: number) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 10);
}

export function hiringStatusLabel(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => {
      if (part === "hr" || part === "it") {
        return part.toUpperCase();
      }
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(" ");
}

export const DEFAULT_ONBOARDING_TASKS = [
  { title: "Collect identity and joining documents", ownerRole: "HR", dueOffsetDays: 3 },
  { title: "Provision laptop and access", ownerRole: "IT", dueOffsetDays: 2 },
  { title: "Hold manager welcome meeting", ownerRole: "MANAGER", dueOffsetDays: 5 },
  { title: "Complete employee profile", ownerRole: "EMPLOYEE", dueOffsetDays: 7 },
  { title: "Acknowledge workplace policies", ownerRole: "EMPLOYEE", dueOffsetDays: 7 },
] as const;

export const DEFAULT_CLEARANCE_ITEMS = [
  { title: "Manager handover complete", ownerRole: "MANAGER" },
  { title: "IT assets returned", ownerRole: "IT" },
  { title: "Finance dues cleared", ownerRole: "HR" },
  { title: "HR documents collected", ownerRole: "HR" },
  { title: "System access revoked", ownerRole: "IT" },
] as const;
