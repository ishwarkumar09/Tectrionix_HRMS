import type { CalendarProvider } from "@/services/calendar/types";

export const internalCalendarProvider: CalendarProvider = {
  key: "INTERNAL",
  configured: true,
  async createEvent() {
    return {
      externalEventId: "",
      externalCalendarId: "internal",
      meetingUrl: null,
      etag: null,
    };
  },
  async updateEvent() {
    return {
      externalEventId: "",
      externalCalendarId: "internal",
      meetingUrl: null,
      etag: null,
    };
  },
  async cancelEvent() {},
  async getAvailability({ userIds, startsAt, endsAt }) {
    return userIds.map((userId) => ({
      userId,
      startsAt,
      endsAt,
      status: "UNKNOWN" as const,
    }));
  },
};
