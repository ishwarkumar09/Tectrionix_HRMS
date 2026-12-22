import { googleCalendarProvider } from "@/services/calendar/google";
import { internalCalendarProvider } from "@/services/calendar/internal";
import { microsoftCalendarProvider } from "@/services/calendar/microsoft";
import type { CalendarProvider } from "@/services/calendar/types";
import type { CalendarProviderKey } from "@/lib/project-constants";

export function getCalendarProvider(key: CalendarProviderKey): CalendarProvider {
  if (key === "GOOGLE") {
    return googleCalendarProvider;
  }
  if (key === "MICROSOFT") {
    return microsoftCalendarProvider;
  }
  return internalCalendarProvider;
}
