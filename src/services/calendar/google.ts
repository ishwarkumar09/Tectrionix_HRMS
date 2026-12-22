import { env } from "@/lib/env";
import type { CalendarEventInput, CalendarEventResult, CalendarProvider } from "@/services/calendar/types";

export function googleCalendarConfigured() {
  return Boolean(env.GOOGLE_CALENDAR_CLIENT_ID && env.GOOGLE_CALENDAR_CLIENT_SECRET);
}

export const googleCalendarProvider: CalendarProvider = {
  key: "GOOGLE",
  get configured() {
    return googleCalendarConfigured();
  },
  async createEvent() {
    throw new Error("Google Calendar is not connected or credentials are missing.");
  },
  async updateEvent() {
    throw new Error("Google Calendar is not connected or credentials are missing.");
  },
  async cancelEvent() {
    throw new Error("Google Calendar is not connected or credentials are missing.");
  },
  async getAvailability({ userIds, startsAt, endsAt }) {
    return userIds.map((userId) => ({
      userId,
      startsAt,
      endsAt,
      status: "UNKNOWN" as const,
    }));
  },
};

export function googleAuthorizeUrl(state: string) {
  if (!googleCalendarConfigured()) {
    throw new Error("Google Calendar credentials are not configured.");
  }
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CALENDAR_CLIENT_ID!,
    redirect_uri: `${env.NEXT_PUBLIC_APP_URL}/api/calendar/google/callback`,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    scope: "https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.freebusy",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

type GoogleTokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
};

export async function exchangeGoogleCode(code: string) {
  if (!googleCalendarConfigured()) {
    throw new Error("Google Calendar credentials are not configured.");
  }
  const body = new URLSearchParams({
    code,
    client_id: env.GOOGLE_CALENDAR_CLIENT_ID!,
    client_secret: env.GOOGLE_CALENDAR_CLIENT_SECRET!,
    redirect_uri: `${env.NEXT_PUBLIC_APP_URL}/api/calendar/google/callback`,
    grant_type: "authorization_code",
  });
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const json = (await response.json()) as GoogleTokenResponse;
  if (!response.ok || !json.access_token) {
    throw new Error(json.error ?? "Google token exchange failed.");
  }
  return json;
}

export async function refreshGoogleToken(refreshToken: string) {
  if (!googleCalendarConfigured()) {
    throw new Error("Google Calendar credentials are not configured.");
  }
  const body = new URLSearchParams({
    refresh_token: refreshToken,
    client_id: env.GOOGLE_CALENDAR_CLIENT_ID!,
    client_secret: env.GOOGLE_CALENDAR_CLIENT_SECRET!,
    grant_type: "refresh_token",
  });
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const json = (await response.json()) as GoogleTokenResponse;
  if (!response.ok || !json.access_token) {
    throw new Error(json.error ?? "Google token refresh failed.");
  }
  return json;
}

async function googleFetch(accessToken: string, path: string, init?: RequestInit) {
  const response = await fetch(`https://www.googleapis.com/calendar/v3${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (response.status === 204) {
    return null;
  }
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof json.error?.message === "string" ? json.error.message : "Google Calendar request failed.");
  }
  return json;
}

function googleEventBody(input: CalendarEventInput) {
  return {
    summary: input.title,
    description: input.description ?? "",
    start: { dateTime: input.startsAt.toISOString(), timeZone: input.timezone },
    end: { dateTime: input.endsAt.toISOString(), timeZone: input.timezone },
    attendees: input.attendees.map((email) => ({ email })),
    conferenceData: input.createConference
      ? {
          createRequest: {
            requestId: crypto.randomUUID(),
            conferenceSolutionKey: { type: "hangoutsMeet" },
          },
        }
      : undefined,
  };
}

function googleMeetingUrl(event: { hangoutLink?: string; conferenceData?: { entryPoints?: Array<{ uri?: string }> } }) {
  return event.hangoutLink ?? event.conferenceData?.entryPoints?.find((entry) => entry.uri)?.uri ?? null;
}

export async function googleCreateEvent(
  accessToken: string,
  calendarId: string,
  input: CalendarEventInput,
): Promise<CalendarEventResult> {
  const conference = input.createConference ? "?conferenceDataVersion=1&sendUpdates=all" : "?sendUpdates=all";
  const event = await googleFetch(accessToken, `/calendars/${encodeURIComponent(calendarId)}/events${conference}`, {
    method: "POST",
    body: JSON.stringify(googleEventBody(input)),
  });
  return {
    externalEventId: String(event.id),
    externalCalendarId: calendarId,
    meetingUrl: googleMeetingUrl(event),
    etag: event.etag ?? null,
  };
}

export async function googleUpdateEvent(
  accessToken: string,
  calendarId: string,
  externalEventId: string,
  input: CalendarEventInput,
): Promise<CalendarEventResult> {
  const conference = input.createConference ? "?conferenceDataVersion=1&sendUpdates=all" : "?sendUpdates=all";
  const event = await googleFetch(
    accessToken,
    `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(externalEventId)}${conference}`,
    {
      method: "PATCH",
      body: JSON.stringify(googleEventBody(input)),
    },
  );
  return {
    externalEventId: String(event.id),
    externalCalendarId: calendarId,
    meetingUrl: googleMeetingUrl(event),
    etag: event.etag ?? null,
  };
}

export async function googleCancelEvent(accessToken: string, calendarId: string, externalEventId: string) {
  await googleFetch(
    accessToken,
    `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(externalEventId)}?sendUpdates=all`,
    { method: "DELETE" },
  );
}

export async function googleFreeBusy(
  accessToken: string,
  calendarId: string,
  startsAt: Date,
  endsAt: Date,
) {
  const json = await googleFetch(accessToken, "/freeBusy", {
    method: "POST",
    body: JSON.stringify({
      timeMin: startsAt.toISOString(),
      timeMax: endsAt.toISOString(),
      items: [{ id: calendarId }],
    }),
  });
  const busy = json.calendars?.[calendarId]?.busy ?? [];
  return Array.isArray(busy) ? busy.length > 0 : false;
}

export async function googlePrimaryCalendar(accessToken: string) {
  const json = await googleFetch(accessToken, "/calendars/primary");
  return {
    calendarId: String(json.id ?? "primary"),
    accountEmail: typeof json.id === "string" ? json.id : null,
  };
}
