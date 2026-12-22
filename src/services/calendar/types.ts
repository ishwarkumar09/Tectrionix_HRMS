export type CalendarEventInput = {
  title: string;
  description?: string | null;
  startsAt: Date;
  endsAt: Date;
  timezone: string;
  attendees: string[];
  createConference: boolean;
};

export type CalendarEventResult = {
  externalEventId: string;
  externalCalendarId: string;
  meetingUrl: string | null;
  etag: string | null;
};

export type AvailabilitySlot = {
  userId: string;
  startsAt: Date;
  endsAt: Date;
  status: "BUSY" | "FREE" | "UNKNOWN";
};

export type CalendarProvider = {
  key: "INTERNAL" | "GOOGLE" | "MICROSOFT";
  configured: boolean;
  createEvent(input: CalendarEventInput): Promise<CalendarEventResult>;
  updateEvent(externalEventId: string, input: CalendarEventInput): Promise<CalendarEventResult>;
  cancelEvent(externalEventId: string): Promise<void>;
  getAvailability(input: {
    userIds: string[];
    startsAt: Date;
    endsAt: Date;
  }): Promise<AvailabilitySlot[]>;
};
