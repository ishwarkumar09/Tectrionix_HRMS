import { listOverlappingMeetings, getCalendarConnection } from "@/db/queries/meetings";
import { getValidAccessToken } from "@/services/calendar/connections";
import { googleFreeBusy } from "@/services/calendar/google";
import { microsoftFreeBusy } from "@/services/calendar/microsoft";
import type { AvailabilitySlot } from "@/services/calendar/types";
import type { CalendarProviderKey } from "@/lib/project-constants";

export async function checkAvailability(input: {
  userIds: string[];
  startsAt: Date;
  endsAt: Date;
  provider: CalendarProviderKey;
}): Promise<AvailabilitySlot[]> {
  const overlaps = await listOverlappingMeetings(input.userIds, input.startsAt, input.endsAt);
  const busy = new Set(overlaps.map((row) => row.userId));
  const slots: AvailabilitySlot[] = [];

  for (const userId of input.userIds) {
    if (busy.has(userId)) {
      slots.push({ userId, startsAt: input.startsAt, endsAt: input.endsAt, status: "BUSY" });
      continue;
    }
    if (input.provider === "INTERNAL") {
      slots.push({ userId, startsAt: input.startsAt, endsAt: input.endsAt, status: "FREE" });
      continue;
    }
    const connection = await getCalendarConnection(userId, input.provider);
    if (!connection || connection.status !== "CONNECTED") {
      slots.push({ userId, startsAt: input.startsAt, endsAt: input.endsAt, status: "UNKNOWN" });
      continue;
    }
    try {
      const { accessToken, connection: live } = await getValidAccessToken(userId, input.provider);
      const remoteBusy =
        input.provider === "GOOGLE"
          ? await googleFreeBusy(accessToken, live.calendarId ?? "primary", input.startsAt, input.endsAt)
          : await microsoftFreeBusy(accessToken, input.startsAt, input.endsAt);
      if (remoteBusy === null) {
        slots.push({ userId, startsAt: input.startsAt, endsAt: input.endsAt, status: "UNKNOWN" });
      } else {
        slots.push({
          userId,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          status: remoteBusy ? "BUSY" : "FREE",
        });
      }
    } catch {
      slots.push({ userId, startsAt: input.startsAt, endsAt: input.endsAt, status: "UNKNOWN" });
    }
  }

  return slots;
}
