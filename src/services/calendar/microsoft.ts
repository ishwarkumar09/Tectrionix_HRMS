import { env } from "@/lib/env";
import type { CalendarEventInput, CalendarEventResult, CalendarProvider } from "@/services/calendar/types";

export function microsoftCalendarConfigured() {
  return Boolean(env.MICROSOFT_CALENDAR_CLIENT_ID && env.MICROSOFT_CALENDAR_CLIENT_SECRET);
}

export const microsoftCalendarProvider: CalendarProvider = {
  key: "MICROSOFT",
  get configured() {
    return microsoftCalendarConfigured();
  },
  async createEvent() {
    throw new Error("Microsoft Calendar is not connected or credentials are missing.");
  },
  async updateEvent() {
    throw new Error("Microsoft Calendar is not connected or credentials are missing.");
  },
  async cancelEvent() {
    throw new Error("Microsoft Calendar is not connected or credentials are missing.");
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

export function microsoftAuthorizeUrl(state: string) {
  if (!microsoftCalendarConfigured()) {
    throw new Error("Microsoft Calendar credentials are not configured.");
  }
  const tenant = env.MICROSOFT_CALENDAR_TENANT_ID ?? "common";
  const params = new URLSearchParams({
    client_id: env.MICROSOFT_CALENDAR_CLIENT_ID!,
    redirect_uri: `${env.NEXT_PUBLIC_APP_URL}/api/calendar/microsoft/callback`,
    response_type: "code",
    response_mode: "query",
    scope: "offline_access Calendars.ReadWrite OnlineMeetings.ReadWrite",
    state,
  });
  return `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/authorize?${params.toString()}`;
}

type MicrosoftTokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
};

function microsoftTokenUrl() {
  const tenant = env.MICROSOFT_CALENDAR_TENANT_ID ?? "common";
  return `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`;
}

export async function exchangeMicrosoftCode(code: string) {
  if (!microsoftCalendarConfigured()) {
    throw new Error("Microsoft Calendar credentials are not configured.");
  }
  const body = new URLSearchParams({
    code,
    client_id: env.MICROSOFT_CALENDAR_CLIENT_ID!,
    client_secret: env.MICROSOFT_CALENDAR_CLIENT_SECRET!,
    redirect_uri: `${env.NEXT_PUBLIC_APP_URL}/api/calendar/microsoft/callback`,
    grant_type: "authorization_code",
  });
  const response = await fetch(microsoftTokenUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const json = (await response.json()) as MicrosoftTokenResponse;
  if (!response.ok || !json.access_token) {
    throw new Error(json.error_description ?? json.error ?? "Microsoft token exchange failed.");
  }
  return json;
}

export async function refreshMicrosoftToken(refreshToken: string) {
  if (!microsoftCalendarConfigured()) {
    throw new Error("Microsoft Calendar credentials are not configured.");
  }
  const body = new URLSearchParams({
    refresh_token: refreshToken,
    client_id: env.MICROSOFT_CALENDAR_CLIENT_ID!,
    client_secret: env.MICROSOFT_CALENDAR_CLIENT_SECRET!,
    grant_type: "refresh_token",
  });
  const response = await fetch(microsoftTokenUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const json = (await response.json()) as MicrosoftTokenResponse;
  if (!response.ok || !json.access_token) {
    throw new Error(json.error_description ?? json.error ?? "Microsoft token refresh failed.");
  }
  return json;
}

async function graphFetch(accessToken: string, path: string, init?: RequestInit) {
  const response = await fetch(`https://graph.microsoft.com/v1.0${path}`, {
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
    throw new Error(typeof json.error?.message === "string" ? json.error.message : "Microsoft Graph request failed.");
  }
  return json;
}

function microsoftEventBody(input: CalendarEventInput) {
  return {
    subject: input.title,
    body: { contentType: "HTML", content: input.description ?? "" },
    start: { dateTime: input.startsAt.toISOString().replace("Z", ""), timeZone: "UTC" },
    end: { dateTime: input.endsAt.toISOString().replace("Z", ""), timeZone: "UTC" },
    attendees: input.attendees.map((email) => ({
      emailAddress: { address: email },
      type: "required",
    })),
    isOnlineMeeting: input.createConference,
    onlineMeetingProvider: input.createConference ? "teamsForBusiness" : undefined,
  };
}

export async function microsoftCreateEvent(
  accessToken: string,
  input: CalendarEventInput,
): Promise<CalendarEventResult> {
  const event = await graphFetch(accessToken, "/me/events", {
    method: "POST",
    body: JSON.stringify(microsoftEventBody(input)),
  });
  return {
    externalEventId: String(event.id),
    externalCalendarId: "me",
    meetingUrl: event.onlineMeeting?.joinUrl ?? null,
    etag: event["@odata.etag"] ?? null,
  };
}

export async function microsoftUpdateEvent(
  accessToken: string,
  externalEventId: string,
  input: CalendarEventInput,
): Promise<CalendarEventResult> {
  const event = await graphFetch(accessToken, `/me/events/${encodeURIComponent(externalEventId)}`, {
    method: "PATCH",
    body: JSON.stringify(microsoftEventBody(input)),
  });
  return {
    externalEventId: String(event.id ?? externalEventId),
    externalCalendarId: "me",
    meetingUrl: event.onlineMeeting?.joinUrl ?? null,
    etag: event["@odata.etag"] ?? null,
  };
}

export async function microsoftCancelEvent(accessToken: string, externalEventId: string) {
  await graphFetch(accessToken, `/me/events/${encodeURIComponent(externalEventId)}`, {
    method: "DELETE",
  });
}

export async function microsoftFreeBusy(accessToken: string, startsAt: Date, endsAt: Date) {
  const json = await graphFetch(accessToken, "/me/calendar/getSchedule", {
    method: "POST",
    body: JSON.stringify({
      schedules: ["me"],
      startTime: { dateTime: startsAt.toISOString(), timeZone: "UTC" },
      endTime: { dateTime: endsAt.toISOString(), timeZone: "UTC" },
      availabilityViewInterval: 30,
    }),
  });
  const schedule = json.value?.[0];
  if (!schedule) {
    return null;
  }
  const items = schedule.scheduleItems ?? [];
  return items.some((item: { status?: string }) => item.status && item.status !== "free");
}

export async function microsoftAccount(accessToken: string) {
  try {
    const json = await graphFetch(accessToken, "/me");
    return typeof json.mail === "string" ? json.mail : typeof json.userPrincipalName === "string" ? json.userPrincipalName : null;
  } catch {
    return null;
  }
}
