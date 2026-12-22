import { and, asc, eq, gte, inArray, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  calendarConnections,
  calendarEventMappings,
  issues,
  meetingActionItems,
  meetingAttendees,
  meetingIssues,
  meetingNotes,
  meetings,
  user,
} from "@/db/schema";

export async function listProjectMeetings(projectId: string) {
  return db
    .select({
      id: meetings.id,
      title: meetings.title,
      meetingType: meetings.meetingType,
      status: meetings.status,
      startsAt: meetings.startsAt,
      endsAt: meetings.endsAt,
      timezone: meetings.timezone,
      provider: meetings.provider,
      meetingUrl: meetings.meetingUrl,
      sprintId: meetings.sprintId,
      organizerName: user.name,
    })
    .from(meetings)
    .leftJoin(user, eq(meetings.organizerId, user.id))
    .where(eq(meetings.projectId, projectId))
    .orderBy(asc(meetings.startsAt));
}

export async function getMeetingById(id: string) {
  const [row] = await db.select().from(meetings).where(eq(meetings.id, id)).limit(1);
  return row ?? null;
}

export async function listMeetingAttendees(meetingId: string) {
  return db
    .select({
      userId: meetingAttendees.userId,
      required: meetingAttendees.required,
      rsvp: meetingAttendees.rsvp,
      name: user.name,
      email: user.email,
    })
    .from(meetingAttendees)
    .innerJoin(user, eq(meetingAttendees.userId, user.id))
    .where(eq(meetingAttendees.meetingId, meetingId));
}

export async function getMeetingNotes(meetingId: string) {
  const [row] = await db.select().from(meetingNotes).where(eq(meetingNotes.meetingId, meetingId)).limit(1);
  return row ?? null;
}

export async function listMeetingActionItems(meetingId: string) {
  return db
    .select()
    .from(meetingActionItems)
    .where(eq(meetingActionItems.meetingId, meetingId))
    .orderBy(asc(meetingActionItems.createdAt));
}

export async function listMeetingIssues(meetingId: string) {
  return db
    .select({
      issueId: issues.id,
      issueKey: issues.issueKey,
      title: issues.title,
    })
    .from(meetingIssues)
    .innerJoin(issues, eq(meetingIssues.issueId, issues.id))
    .where(eq(meetingIssues.meetingId, meetingId));
}

export async function listMeetingsInRange(projectId: string, start: Date, end: Date) {
  return db
    .select()
    .from(meetings)
    .where(and(eq(meetings.projectId, projectId), gte(meetings.startsAt, start), lte(meetings.startsAt, end)))
    .orderBy(asc(meetings.startsAt));
}

export async function listOverlappingMeetings(userIds: string[], startsAt: Date, endsAt: Date) {
  if (userIds.length === 0) {
    return [];
  }
  return db
    .select({
      userId: meetingAttendees.userId,
      meetingId: meetings.id,
      startsAt: meetings.startsAt,
      endsAt: meetings.endsAt,
    })
    .from(meetingAttendees)
    .innerJoin(meetings, eq(meetingAttendees.meetingId, meetings.id))
    .where(
      and(
        inArray(meetingAttendees.userId, userIds),
        eq(meetings.status, "SCHEDULED"),
        lte(meetings.startsAt, endsAt),
        gte(meetings.endsAt, startsAt),
      ),
    );
}

export async function listCalendarConnections(userId: string) {
  return db.select().from(calendarConnections).where(eq(calendarConnections.userId, userId));
}

export async function getCalendarConnection(userId: string, provider: string) {
  const [row] = await db
    .select()
    .from(calendarConnections)
    .where(and(eq(calendarConnections.userId, userId), eq(calendarConnections.provider, provider)))
    .limit(1);
  return row ?? null;
}

export async function getMeetingEventMapping(meetingId: string, provider: string) {
  const [row] = await db
    .select()
    .from(calendarEventMappings)
    .where(and(eq(calendarEventMappings.meetingId, meetingId), eq(calendarEventMappings.provider, provider)))
    .limit(1);
  return row ?? null;
}
