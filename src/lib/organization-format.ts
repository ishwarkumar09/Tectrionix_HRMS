export const DEFAULT_ORGANIZATION_TIMEZONE = "Asia/Kolkata";
export const DEFAULT_DATE_FORMAT = "dd MMM yyyy";
export const DEFAULT_WEEK_STARTS_ON = 1;

export const DATE_FORMAT_OPTIONS = [
  "dd MMM yyyy",
  "yyyy-MM-dd",
  "dd/MM/yyyy",
  "MM/dd/yyyy",
] as const;

export const WEEK_START_OPTIONS = [
  { value: 0, label: "Sunday" },
  { value: 1, label: "Monday" },
] as const;

export function isSupportedTimeZone(timezone: string) {
  try {
    Intl.DateTimeFormat("en-US", { timeZone: timezone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function listSupportedTimeZones(extra: string[] = []) {
  const zones =
    typeof Intl.supportedValuesOf === "function"
      ? Intl.supportedValuesOf("timeZone")
      : [DEFAULT_ORGANIZATION_TIMEZONE, "UTC"];

  return [...new Set([...extra, DEFAULT_ORGANIZATION_TIMEZONE, ...zones])];
}

export function formatInOrganizationTimezone(
  value: Date,
  timezone: string,
  options?: Intl.DateTimeFormatOptions,
) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    ...options,
  }).format(value);
}
