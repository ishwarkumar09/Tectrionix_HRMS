export const SHIFT_CATEGORIES = [
  "GENERAL",
  "MORNING",
  "EVENING",
  "NIGHT",
  "FLEXIBLE",
  "SPLIT",
  "ROTATIONAL",
] as const;
export type ShiftCategory = (typeof SHIFT_CATEGORIES)[number];

export const SHIFT_CATEGORY_LABELS: Record<ShiftCategory, string> = {
  GENERAL: "General",
  MORNING: "Morning",
  EVENING: "Evening",
  NIGHT: "Night",
  FLEXIBLE: "Flexible",
  SPLIT: "Split",
  ROTATIONAL: "Rotational",
};

export const WORK_MODES = ["OFFICE", "REMOTE", "WFH", "ON_DUTY"] as const;
export type WorkMode = (typeof WORK_MODES)[number];

export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  OFFICE: "Office",
  REMOTE: "Remote",
  WFH: "Work from home",
  ON_DUTY: "On duty",
};

export const REQUEST_STATUSES = [
  "PENDING",
  "PENDING_HR",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
] as const;

export const TIMESHEET_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "APPROVED",
  "REJECTED",
] as const;
export type TimesheetStatus = (typeof TIMESHEET_STATUSES)[number];

export const TIMESHEET_STATUS_LABELS: Record<TimesheetStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

export function shiftCategoryLabel(value: string) {
  return SHIFT_CATEGORY_LABELS[value as ShiftCategory] ?? value;
}

export function workModeLabel(value: string) {
  return WORK_MODE_LABELS[value as WorkMode] ?? value;
}

export function timesheetStatusLabel(value: string) {
  return TIMESHEET_STATUS_LABELS[value as TimesheetStatus] ?? value;
}

export function requestStatusLabel(value: string) {
  if (value === "PENDING_HR") {
    return "Pending HR";
  }
  if (value === "PENDING") {
    return "Pending";
  }
  if (value === "APPROVED") {
    return "Approved";
  }
  if (value === "REJECTED") {
    return "Rejected";
  }
  if (value === "CANCELLED") {
    return "Cancelled";
  }
  return value;
}
