import { getOrganizationSettings } from "@/db/queries/organization";
import {
  DEFAULT_DATE_FORMAT,
  DEFAULT_ORGANIZATION_TIMEZONE,
  DEFAULT_WEEK_STARTS_ON,
} from "@/lib/organization-format";

export {
  DATE_FORMAT_OPTIONS,
  DEFAULT_DATE_FORMAT,
  DEFAULT_ORGANIZATION_TIMEZONE,
  DEFAULT_WEEK_STARTS_ON,
  WEEK_START_OPTIONS,
  formatInOrganizationTimezone,
  isSupportedTimeZone,
  listSupportedTimeZones,
} from "@/lib/organization-format";

export async function getOrganizationTimezone() {
  const settings = await getOrganizationSettings();
  return settings?.timezone ?? DEFAULT_ORGANIZATION_TIMEZONE;
}

export async function getOrganizationDateFormat() {
  const settings = await getOrganizationSettings();
  return settings?.dateFormat ?? DEFAULT_DATE_FORMAT;
}

export async function getOrganizationWeekStartsOn() {
  const settings = await getOrganizationSettings();
  return settings?.weekStartsOn ?? DEFAULT_WEEK_STARTS_ON;
}
