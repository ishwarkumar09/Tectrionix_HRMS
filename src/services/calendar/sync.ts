import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { calendarEventMappings, meetings } from "@/db/schema";
import { getMeetingEventMapping } from "@/db/queries/meetings";
import { getValidAccessToken } from "@/services/calendar/connections";
import {
  googleCancelEvent,
  googleCreateEvent,
  googleUpdateEvent,
} from "@/services/calendar/google";
import {
  microsoftCancelEvent,
  microsoftCreateEvent,
  microsoftUpdateEvent,
} from "@/services/calendar/microsoft";
import type { CalendarEventInput } from "@/services/calendar/types";

export async function syncMeetingToProvider(input: {
  meetingId: string;
  organizerId: string;
  provider: "GOOGLE" | "MICROSOFT";
  event: CalendarEventInput;
}) {
  const existing = await getMeetingEventMapping(input.meetingId, input.provider);
  try {
    const { connection, accessToken } = await getValidAccessToken(input.organizerId, input.provider);
    const result =
      input.provider === "GOOGLE"
        ? existing?.externalEventId
          ? await googleUpdateEvent(accessToken, connection.calendarId ?? "primary", existing.externalEventId, input.event)
          : await googleCreateEvent(accessToken, connection.calendarId ?? "primary", input.event)
        : existing?.externalEventId
          ? await microsoftUpdateEvent(accessToken, existing.externalEventId, input.event)
          : await microsoftCreateEvent(accessToken, input.event);

    const values = {
      meetingId: input.meetingId,
      connectionId: connection.id,
      provider: input.provider,
      externalCalendarId: result.externalCalendarId,
      externalEventId: result.externalEventId,
      etag: result.etag,
      syncStatus: "SYNCED",
      lastSyncedAt: new Date(),
      lastError: null,
    };
    if (existing) {
      await db.update(calendarEventMappings).set(values).where(eq(calendarEventMappings.id, existing.id));
    } else {
      await db.insert(calendarEventMappings).values(values);
    }
    if (result.meetingUrl) {
      await db
        .update(meetings)
        .set({ meetingUrl: result.meetingUrl, updatedAt: new Date() })
        .where(eq(meetings.id, input.meetingId));
    }
    return { ok: true as const, meetingUrl: result.meetingUrl };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Calendar synchronization failed.";
    const values = {
      meetingId: input.meetingId,
      provider: input.provider,
      syncStatus: "FAILED",
      lastError: message,
      retryCount: (existing?.retryCount ?? 0) + 1,
    };
    if (existing) {
      await db.update(calendarEventMappings).set(values).where(eq(calendarEventMappings.id, existing.id));
    } else {
      await db.insert(calendarEventMappings).values(values);
    }
    return { ok: false as const, error: message };
  }
}

export async function cancelMeetingOnProvider(input: {
  meetingId: string;
  organizerId: string;
  provider: "GOOGLE" | "MICROSOFT";
}) {
  const existing = await getMeetingEventMapping(input.meetingId, input.provider);
  if (!existing?.externalEventId) {
    return { ok: true as const };
  }
  try {
    const { connection, accessToken } = await getValidAccessToken(input.organizerId, input.provider);
    if (input.provider === "GOOGLE") {
      await googleCancelEvent(accessToken, connection.calendarId ?? "primary", existing.externalEventId);
    } else {
      await microsoftCancelEvent(accessToken, existing.externalEventId);
    }
    await db
      .update(calendarEventMappings)
      .set({ syncStatus: "CANCELLED", lastSyncedAt: new Date(), lastError: null })
      .where(and(eq(calendarEventMappings.meetingId, input.meetingId), eq(calendarEventMappings.provider, input.provider)));
    return { ok: true as const };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Calendar cancellation failed.";
    await db
      .update(calendarEventMappings)
      .set({
        syncStatus: "FAILED",
        lastError: message,
        retryCount: (existing.retryCount ?? 0) + 1,
      })
      .where(eq(calendarEventMappings.id, existing.id));
    return { ok: false as const, error: message };
  }
}
