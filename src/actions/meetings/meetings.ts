"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  issues,
  meetingActionItems,
  meetingAttendees,
  meetingIssues,
  meetingNotes,
  meetings,
  projects,
} from "@/db/schema";
import {
  getMeetingById,
  listCalendarConnections,
  listMeetingAttendees,
} from "@/db/queries/meetings";
import {
  getIssueById,
  getProjectById,
  getProjectMembership,
  listProjectMembers,
  listWorkflowStatuses,
  writeActivityLog,
} from "@/db/queries/projects";
import { getSprintById } from "@/db/queries/sprints";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { writeAuditLog } from "@/lib/audit";
import { formatIssueKey, nextIssueRank } from "@/lib/project-constants";
import { isValidTimeZone, zonedLocalToUtc } from "@/lib/meeting-time";
import { notificationDedupeKey } from "@/lib/notification-links";
import { writeNotifications } from "@/lib/notifications";
import { requireAuth } from "@/lib/permissions";
import { canCreateIssue, canManageMeetings, canViewProject } from "@/lib/project-access";
import {
  convertMeetingActionItemSchema,
  meetingActionItemSchema,
  meetingNotesSchema,
  meetingRsvpSchema,
  meetingStatusSchema,
  meetingUpdateSchema,
  meetingWriteSchema,
} from "@/lib/validators/projects";
import { checkAvailability } from "@/services/calendar/availability";
import { calendarProviderConfigured, disconnectCalendar } from "@/services/calendar/connections";
import { cancelMeetingOnProvider, syncMeetingToProvider } from "@/services/calendar/sync";
import { withProjectIssueLock } from "@/services/issues/hierarchy";

function revalidateMeetings(projectId: string, meetingId?: string) {
  revalidatePath(`/projects/${projectId}/meetings`);
  revalidatePath(`/projects/${projectId}/views`);
  revalidatePath(`/projects/${projectId}/standup`);
  revalidatePath(`/projects/${projectId}/planning`);
  if (meetingId) {
    revalidatePath(`/projects/${projectId}/meetings/${meetingId}`);
  }
}

function parseAttendeeIds(raw: string, organizerId: string, memberIds: Set<string>) {
  const ids = raw
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const unique = [...new Set([organizerId, ...ids])];
  return unique.filter((id) => memberIds.has(id));
}

async function requireMeetingAccess(meetingId: string) {
  const actor = await requireAuth();
  const meeting = await getMeetingById(meetingId);
  if (!meeting) {
    throw new Error("Meeting not found.");
  }
  const membership = await getProjectMembership(meeting.projectId, actor.id);
  if (!canViewProject(actor, membership?.role ?? null)) {
    throw new Error("Project access required.");
  }
  return { actor, meeting, membership };
}

export async function createMeetingAction(
  formData: FormData,
): Promise<ActionResult<{ id: string; syncWarning?: string }>> {
  try {
    const actor = await requireAuth();
    const parsed = meetingWriteSchema.safeParse({
      projectId: formData.get("projectId"),
      sprintId: formData.get("sprintId"),
      title: formData.get("title"),
      description: formData.get("description"),
      meetingType: formData.get("meetingType") || "GENERAL",
      startsAt: formData.get("startsAt"),
      endsAt: formData.get("endsAt"),
      timezone: formData.get("timezone") || "UTC",
      location: formData.get("location"),
      provider: formData.get("provider") || "INTERNAL",
      agenda: formData.get("agenda"),
      attendeeIds: formData.get("attendeeIds") ?? "",
      createConference: formData.get("createConference") ?? "",
      confirmBusy: formData.get("confirmBusy") ?? "",
      confirmUnknown: formData.get("confirmUnknown") ?? "",
      meetingUrl: formData.get("meetingUrl"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid meeting.");
    }
    if (!isValidTimeZone(parsed.data.timezone)) {
      return fail("Choose a valid IANA timezone.");
    }
    const project = await getProjectById(parsed.data.projectId);
    if (!project || project.archivedAt) {
      return fail("Project not found.");
    }
    const membership = await getProjectMembership(project.id, actor.id);
    if (!canManageMeetings(actor, membership?.role ?? null)) {
      return fail("You do not have permission to schedule meetings.");
    }
    if (parsed.data.sprintId) {
      const sprint = await getSprintById(parsed.data.sprintId);
      if (!sprint || sprint.projectId !== project.id) {
        return fail("Choose a sprint from this project.");
      }
    }
    const startsAt = zonedLocalToUtc(parsed.data.startsAt, parsed.data.timezone);
    const endsAt = zonedLocalToUtc(parsed.data.endsAt, parsed.data.timezone);
    if (!(startsAt < endsAt)) {
      return fail("Meeting end time must be after the start time.");
    }
    const members = await listProjectMembers(project.id);
    const memberIds = new Set(members.map((member) => member.userId));
    const attendeeIds = parseAttendeeIds(parsed.data.attendeeIds, actor.id, memberIds);
    const availability = await checkAvailability({
      userIds: attendeeIds,
      startsAt,
      endsAt,
      provider: parsed.data.provider,
    });
    if (availability.some((slot) => slot.status === "BUSY") && parsed.data.confirmBusy !== "on") {
      return fail("One or more attendees are busy. Confirm to schedule anyway.");
    }
    if (availability.some((slot) => slot.status === "UNKNOWN") && parsed.data.confirmUnknown !== "on") {
      return fail("Availability is unknown for one or more attendees. Confirm to schedule anyway.");
    }
    if (parsed.data.provider !== "INTERNAL") {
      if (!calendarProviderConfigured(parsed.data.provider)) {
        return fail("That calendar provider is not configured. Use the internal calendar or add credentials.");
      }
      const connections = await listCalendarConnections(actor.id);
      const connected = connections.some(
        (row) => row.provider === parsed.data.provider && row.status === "CONNECTED",
      );
      if (!connected) {
        return fail("Connect the selected calendar provider before creating an external event.");
      }
    }

    const [meeting] = await db
      .insert(meetings)
      .values({
        projectId: project.id,
        sprintId: parsed.data.sprintId ?? null,
        organizerId: actor.id,
        title: parsed.data.title,
        description: parsed.data.description,
        meetingType: parsed.data.meetingType,
        startsAt,
        endsAt,
        timezone: parsed.data.timezone,
        location: parsed.data.location,
        provider: parsed.data.provider,
        meetingUrl: parsed.data.meetingUrl,
        agenda: parsed.data.agenda,
      })
      .returning({ id: meetings.id });

    await db.insert(meetingAttendees).values(
      attendeeIds.map((userId) => ({
        meetingId: meeting.id,
        userId,
        required: true,
        rsvp: userId === actor.id ? "ACCEPTED" : "PENDING",
      })),
    );

    let syncWarning: string | undefined;
    if (parsed.data.provider === "GOOGLE" || parsed.data.provider === "MICROSOFT") {
      const attendeeEmails = members
        .filter((member) => attendeeIds.includes(member.userId))
        .map((member) => member.email);
      const sync = await syncMeetingToProvider({
        meetingId: meeting.id,
        organizerId: actor.id,
        provider: parsed.data.provider,
        event: {
          title: parsed.data.title,
          description: parsed.data.description,
          startsAt,
          endsAt,
          timezone: parsed.data.timezone,
          attendees: attendeeEmails,
          createConference: parsed.data.createConference === "on",
        },
      });
      if (!sync.ok) {
        syncWarning = `Meeting saved internally, but calendar sync failed: ${sync.error}`;
      }
    }

    await writeNotifications(
      attendeeIds
        .filter((userId) => userId !== actor.id)
        .map((userId) => ({
          userId,
          type: "meeting.invited",
          title: "Meeting invitation",
          message: parsed.data.title,
          entityType: "meeting",
          entityId: meeting.id,
          dedupeKey: notificationDedupeKey("meeting.invited", meeting.id, userId),
        })),
    );
    await writeActivityLog({
      actorId: actor.id,
      entityType: "meeting",
      entityId: meeting.id,
      action: "meeting.created",
      meta: { title: parsed.data.title, projectId: project.id },
    });
    await writeAuditLog({
      actorId: actor.id,
      action: "meeting.created",
      entityType: "meeting",
      entityId: meeting.id,
    });
    const { dispatchProjectWorkflow } = await import("@/services/automation/engine");
    await dispatchProjectWorkflow({
      trigger: "meeting.scheduled",
      projectId: project.id,
      entityType: "meeting",
      entityId: meeting.id,
      actorUserId: actor.id,
      payload: { title: parsed.data.title, meetingType: parsed.data.meetingType },
    });
    revalidateMeetings(project.id, meeting.id);
    return ok({ id: meeting.id, syncWarning });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to create the meeting.");
  }
}

export async function updateMeetingAction(formData: FormData): Promise<ActionResult> {
  try {
    const parsed = meetingUpdateSchema.safeParse({
      meetingId: formData.get("meetingId"),
      projectId: formData.get("projectId"),
      sprintId: formData.get("sprintId"),
      title: formData.get("title"),
      description: formData.get("description"),
      meetingType: formData.get("meetingType") || "GENERAL",
      startsAt: formData.get("startsAt"),
      endsAt: formData.get("endsAt"),
      timezone: formData.get("timezone") || "UTC",
      location: formData.get("location"),
      provider: formData.get("provider") || "INTERNAL",
      agenda: formData.get("agenda"),
      attendeeIds: formData.get("attendeeIds") ?? "",
      createConference: formData.get("createConference") ?? "",
      confirmBusy: formData.get("confirmBusy") ?? "",
      confirmUnknown: formData.get("confirmUnknown") ?? "",
      meetingUrl: formData.get("meetingUrl"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid meeting.");
    }
    const { actor, meeting, membership } = await requireMeetingAccess(parsed.data.meetingId);
    if (meeting.projectId !== parsed.data.projectId) {
      return fail("Meeting does not belong to this project.");
    }
    if (!canManageMeetings(actor, membership?.role ?? null) && meeting.organizerId !== actor.id) {
      return fail("You do not have permission to edit this meeting.");
    }
    if (meeting.status !== "SCHEDULED") {
      return fail("Only scheduled meetings can be edited.");
    }
    if (!isValidTimeZone(parsed.data.timezone)) {
      return fail("Choose a valid IANA timezone.");
    }
    const startsAt = zonedLocalToUtc(parsed.data.startsAt, parsed.data.timezone);
    const endsAt = zonedLocalToUtc(parsed.data.endsAt, parsed.data.timezone);
    if (!(startsAt < endsAt)) {
      return fail("Meeting end time must be after the start time.");
    }
    await db
      .update(meetings)
      .set({
        title: parsed.data.title,
        description: parsed.data.description,
        meetingType: parsed.data.meetingType,
        sprintId: parsed.data.sprintId ?? null,
        startsAt,
        endsAt,
        timezone: parsed.data.timezone,
        location: parsed.data.location,
        agenda: parsed.data.agenda,
        meetingUrl: parsed.data.meetingUrl ?? meeting.meetingUrl,
        updatedAt: new Date(),
      })
      .where(eq(meetings.id, meeting.id));
    if (meeting.provider === "GOOGLE" || meeting.provider === "MICROSOFT") {
      const attendees = await listMeetingAttendees(meeting.id);
      await syncMeetingToProvider({
        meetingId: meeting.id,
        organizerId: meeting.organizerId,
        provider: meeting.provider,
        event: {
          title: parsed.data.title,
          description: parsed.data.description,
          startsAt,
          endsAt,
          timezone: parsed.data.timezone,
          attendees: attendees.map((row) => row.email),
          createConference: false,
        },
      });
    }
    const attendees = await listMeetingAttendees(meeting.id);
    await writeNotifications(
      attendees
        .filter((row) => row.userId !== actor.id)
        .map((row) => ({
          userId: row.userId,
          type: "meeting.rescheduled",
          title: "Meeting updated",
          message: parsed.data.title,
          entityType: "meeting",
          entityId: meeting.id,
          dedupeKey: notificationDedupeKey("meeting.rescheduled", meeting.id, `${row.userId}:${startsAt.toISOString()}`),
        })),
    );
    revalidateMeetings(meeting.projectId, meeting.id);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update the meeting.");
  }
}

export async function saveMeetingNotesAction(formData: FormData): Promise<ActionResult> {
  try {
    const parsed = meetingNotesSchema.safeParse({
      meetingId: formData.get("meetingId"),
      discussion: formData.get("discussion"),
      decisions: formData.get("decisions"),
      blockers: formData.get("blockers"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid notes.");
    }
    const { actor, meeting, membership } = await requireMeetingAccess(parsed.data.meetingId);
    if (!canManageMeetings(actor, membership?.role ?? null) && meeting.organizerId !== actor.id) {
      return fail("You do not have permission to edit meeting notes.");
    }
    await db
      .insert(meetingNotes)
      .values({
        meetingId: meeting.id,
        discussion: parsed.data.discussion,
        decisions: parsed.data.decisions,
        blockers: parsed.data.blockers,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: meetingNotes.meetingId,
        set: {
          discussion: parsed.data.discussion,
          decisions: parsed.data.decisions,
          blockers: parsed.data.blockers,
          updatedAt: new Date(),
        },
      });
    revalidateMeetings(meeting.projectId, meeting.id);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to save notes.");
  }
}

export async function addMeetingActionItemAction(formData: FormData): Promise<ActionResult> {
  try {
    const parsed = meetingActionItemSchema.safeParse({
      meetingId: formData.get("meetingId"),
      title: formData.get("title"),
      ownerId: formData.get("ownerId"),
      dueDate: formData.get("dueDate"),
    });
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Invalid action item.");
    }
    const { actor, meeting, membership } = await requireMeetingAccess(parsed.data.meetingId);
    if (!canManageMeetings(actor, membership?.role ?? null)) {
      return fail("You do not have permission to add action items.");
    }
    if (parsed.data.ownerId) {
      const ownerMembership = await getProjectMembership(meeting.projectId, parsed.data.ownerId);
      if (!ownerMembership) {
        return fail("Action item owners must be project members.");
      }
    }
    await db.insert(meetingActionItems).values({
      meetingId: meeting.id,
      title: parsed.data.title,
      ownerId: parsed.data.ownerId ?? null,
      dueDate: parsed.data.dueDate ? new Date(`${parsed.data.dueDate}T00:00:00Z`) : null,
    });
    revalidateMeetings(meeting.projectId, meeting.id);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to add the action item.");
  }
}

export async function convertMeetingActionItemAction(formData: FormData): Promise<ActionResult<{ issueId: string }>> {
  try {
    const parsed = convertMeetingActionItemSchema.safeParse({
      actionItemId: formData.get("actionItemId"),
    });
    if (!parsed.success) {
      return fail("Invalid action item.");
    }
    const actor = await requireAuth();
    const [item] = await db
      .select()
      .from(meetingActionItems)
      .where(eq(meetingActionItems.id, parsed.data.actionItemId))
      .limit(1);
    if (!item) {
      return fail("Action item not found.");
    }
    if (item.convertedIssueId) {
      return ok({ issueId: item.convertedIssueId });
    }
    const meeting = await getMeetingById(item.meetingId);
    if (!meeting) {
      return fail("Meeting not found.");
    }
    const membership = await getProjectMembership(meeting.projectId, actor.id);
    if (!canCreateIssue(actor, membership?.role ?? null)) {
      return fail("You do not have permission to create issues.");
    }
    const statuses = await listWorkflowStatuses(meeting.projectId);
    const status = statuses[0];
    if (!status) {
      return fail("This project has no workflow status.");
    }
    const created = await withProjectIssueLock(meeting.projectId, async (tx) => {
      const [updated] = await tx
        .update(projects)
        .set({
          issueCounter: sql`${projects.issueCounter} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(projects.id, meeting.projectId))
        .returning({ issueCounter: projects.issueCounter, key: projects.key });
      const issueKey = formatIssueKey(updated.key, updated.issueCounter);
      const [issue] = await tx
        .insert(issues)
        .values({
          projectId: meeting.projectId,
          issueKey,
          title: item.title,
          type: "TASK",
          statusId: status.id,
          assigneeId: item.ownerId,
          reporterId: actor.id,
          dueDate: item.dueDate ? item.dueDate.toISOString().slice(0, 10) : null,
          sprintId: meeting.sprintId,
          rankOrder: nextIssueRank(),
        })
        .returning({ id: issues.id });
      await tx
        .update(meetingActionItems)
        .set({ convertedIssueId: issue.id })
        .where(eq(meetingActionItems.id, item.id));
      await tx.insert(meetingIssues).values({ meetingId: meeting.id, issueId: issue.id }).onConflictDoNothing();
      return issue;
    });
    await writeActivityLog({
      issueId: created.id,
      actorId: actor.id,
      entityType: "issue",
      entityId: created.id,
      action: "issue.created",
      meta: { source: "meeting_action_item", meetingId: meeting.id },
    });
    revalidateMeetings(meeting.projectId, meeting.id);
    revalidatePath(`/projects/${meeting.projectId}`);
    return ok({ issueId: created.id });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to convert the action item.");
  }
}

export async function rsvpMeetingAction(formData: FormData): Promise<ActionResult> {
  try {
    const parsed = meetingRsvpSchema.safeParse({
      meetingId: formData.get("meetingId"),
      rsvp: formData.get("rsvp"),
    });
    if (!parsed.success) {
      return fail("Invalid RSVP.");
    }
    const { actor, meeting } = await requireMeetingAccess(parsed.data.meetingId);
    const attendees = await listMeetingAttendees(meeting.id);
    if (!attendees.some((row) => row.userId === actor.id)) {
      return fail("Only invited attendees can respond.");
    }
    await db
      .update(meetingAttendees)
      .set({ rsvp: parsed.data.rsvp })
      .where(and(eq(meetingAttendees.meetingId, meeting.id), eq(meetingAttendees.userId, actor.id)));
    revalidateMeetings(meeting.projectId, meeting.id);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to save RSVP.");
  }
}

export async function updateMeetingStatusAction(formData: FormData): Promise<ActionResult> {
  try {
    const parsed = meetingStatusSchema.safeParse({
      meetingId: formData.get("meetingId"),
      status: formData.get("status"),
    });
    if (!parsed.success) {
      return fail("Invalid meeting status.");
    }
    const { actor, meeting, membership } = await requireMeetingAccess(parsed.data.meetingId);
    if (!canManageMeetings(actor, membership?.role ?? null) && meeting.organizerId !== actor.id) {
      return fail("You do not have permission to update this meeting.");
    }
    await db
      .update(meetings)
      .set({ status: parsed.data.status, updatedAt: new Date() })
      .where(eq(meetings.id, meeting.id));
    if (parsed.data.status === "CANCELLED" && (meeting.provider === "GOOGLE" || meeting.provider === "MICROSOFT")) {
      await cancelMeetingOnProvider({
        meetingId: meeting.id,
        organizerId: meeting.organizerId,
        provider: meeting.provider,
      });
    }
    const attendees = await listMeetingAttendees(meeting.id);
    await writeNotifications(
      attendees
        .filter((row) => row.userId !== actor.id)
        .map((row) => ({
          userId: row.userId,
          type: parsed.data.status === "CANCELLED" ? "meeting.cancelled" : "meeting.completed",
          title: parsed.data.status === "CANCELLED" ? "Meeting cancelled" : "Meeting completed",
          message: meeting.title,
          entityType: "meeting",
          entityId: meeting.id,
          dedupeKey: notificationDedupeKey(
            parsed.data.status === "CANCELLED" ? "meeting.cancelled" : "meeting.completed",
            meeting.id,
            row.userId,
          ),
        })),
    );
    revalidateMeetings(meeting.projectId, meeting.id);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to update the meeting.");
  }
}

export async function retryMeetingSyncAction(formData: FormData): Promise<ActionResult> {
  try {
    const meetingId = String(formData.get("meetingId") ?? "");
    const { actor, meeting, membership } = await requireMeetingAccess(meetingId);
    if (!canManageMeetings(actor, membership?.role ?? null) && meeting.organizerId !== actor.id) {
      return fail("You do not have permission to retry synchronization.");
    }
    if (meeting.provider !== "GOOGLE" && meeting.provider !== "MICROSOFT") {
      return fail("This meeting uses the internal calendar.");
    }
    const attendees = await listMeetingAttendees(meeting.id);
    const sync = await syncMeetingToProvider({
      meetingId: meeting.id,
      organizerId: meeting.organizerId,
      provider: meeting.provider,
      event: {
        title: meeting.title,
        description: meeting.description,
        startsAt: meeting.startsAt,
        endsAt: meeting.endsAt,
        timezone: meeting.timezone,
        attendees: attendees.map((row) => row.email),
        createConference: Boolean(meeting.meetingUrl) === false,
      },
    });
    revalidateMeetings(meeting.projectId, meeting.id);
    return sync.ok ? ok(undefined) : fail(sync.error);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to retry synchronization.");
  }
}

export async function disconnectCalendarAction(formData: FormData): Promise<ActionResult> {
  try {
    const actor = await requireAuth();
    const provider = String(formData.get("provider") ?? "");
    if (provider !== "GOOGLE" && provider !== "MICROSOFT") {
      return fail("Unknown calendar provider.");
    }
    await disconnectCalendar(actor.id, provider);
    revalidatePath("/calendars");
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to disconnect the calendar.");
  }
}

export async function linkMeetingIssueAction(formData: FormData): Promise<ActionResult> {
  try {
    const meetingId = String(formData.get("meetingId") ?? "");
    const issueId = String(formData.get("issueId") ?? "");
    const { actor, meeting, membership } = await requireMeetingAccess(meetingId);
    if (!canManageMeetings(actor, membership?.role ?? null)) {
      return fail("You do not have permission to link issues.");
    }
    const issue = await getIssueById(issueId);
    if (!issue || issue.projectId !== meeting.projectId) {
      return fail("Choose an issue from this project.");
    }
    await db.insert(meetingIssues).values({ meetingId: meeting.id, issueId: issue.id }).onConflictDoNothing();
    revalidateMeetings(meeting.projectId, meeting.id);
    return ok(undefined);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to link the issue.");
  }
}

export async function previewMeetingAvailabilityAction(formData: FormData): Promise<
  ActionResult<Array<{ userId: string; name: string; status: "BUSY" | "FREE" | "UNKNOWN" }>>
> {
  try {
    const actor = await requireAuth();
    const projectId = String(formData.get("projectId") ?? "");
    const timezone = String(formData.get("timezone") ?? "UTC");
    const startsAtRaw = String(formData.get("startsAt") ?? "");
    const endsAtRaw = String(formData.get("endsAt") ?? "");
    const provider = String(formData.get("provider") ?? "INTERNAL");
    const membership = await getProjectMembership(projectId, actor.id);
    if (!canViewProject(actor, membership?.role ?? null)) {
      return fail("Project access required.");
    }
    if (!isValidTimeZone(timezone)) {
      return fail("Choose a valid IANA timezone.");
    }
    const startsAt = zonedLocalToUtc(startsAtRaw, timezone);
    const endsAt = zonedLocalToUtc(endsAtRaw, timezone);
    const members = await listProjectMembers(projectId);
    const attendeeIds = parseAttendeeIds(String(formData.get("attendeeIds") ?? ""), actor.id, new Set(members.map((m) => m.userId)));
    const slots = await checkAvailability({
      userIds: attendeeIds,
      startsAt,
      endsAt,
      provider: provider === "GOOGLE" || provider === "MICROSOFT" ? provider : "INTERNAL",
    });
    return ok(
      slots.map((slot) => ({
        userId: slot.userId,
        name: members.find((member) => member.userId === slot.userId)?.name ?? "Member",
        status: slot.status,
      })),
    );
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Unable to check availability.");
  }
}
