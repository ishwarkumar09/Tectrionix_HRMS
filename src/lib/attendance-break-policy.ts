import {
  DEFAULT_BREAK_POLICY,
  type AttendanceBreakPolicy,
  type AttendanceBreakType,
} from "@/db/schema/attendance";

export const BREAK_TYPES = ["LUNCH", "SHORT", "OTHER"] as const;

export const BREAK_TYPE_LABELS: Record<AttendanceBreakType, string> = {
  LUNCH: "Lunch",
  SHORT: "Short break",
  OTHER: "Other",
};

export function normalizeBreakPolicy(
  value: unknown,
): AttendanceBreakPolicy {
  const raw =
    value && typeof value === "object"
      ? (value as Partial<AttendanceBreakPolicy>)
      : {};

  const unpaidBreakTypes = Array.isArray(raw.unpaidBreakTypes)
    ? raw.unpaidBreakTypes.filter((item): item is AttendanceBreakType =>
        BREAK_TYPES.includes(item as AttendanceBreakType),
      )
    : DEFAULT_BREAK_POLICY.unpaidBreakTypes;

  return {
    requireEndBreakBeforeCheckout:
      raw.requireEndBreakBeforeCheckout ??
      DEFAULT_BREAK_POLICY.requireEndBreakBeforeCheckout,
    unpaidBreakTypes:
      unpaidBreakTypes.length > 0
        ? unpaidBreakTypes
        : DEFAULT_BREAK_POLICY.unpaidBreakTypes,
    maxBreakMinutes:
      typeof raw.maxBreakMinutes === "number" ? raw.maxBreakMinutes : null,
  };
}

export function isUnpaidBreakType(
  breakType: string,
  policy: AttendanceBreakPolicy,
) {
  return policy.unpaidBreakTypes.includes(breakType as AttendanceBreakType);
}

export function normalizeWeekOffDays(value: unknown) {
  if (!Array.isArray(value)) {
    return [0, 6];
  }
  const days = value
    .map((item) => Number(item))
    .filter((item) => Number.isInteger(item) && item >= 0 && item <= 6);
  return [...new Set(days)].sort((a, b) => a - b);
}
