import {
  boolean,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { issues, projects, sprints } from "./projects";

export const meetings = pgTable(
  "meetings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    sprintId: uuid("sprint_id").references(() => sprints.id, { onDelete: "set null" }),
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    description: text("description"),
    meetingType: text("meeting_type").default("GENERAL").notNull(),
    status: text("status").default("SCHEDULED").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    timezone: text("timezone").default("UTC").notNull(),
    location: text("location"),
    provider: text("provider").default("INTERNAL").notNull(),
    meetingUrl: text("meeting_url"),
    agenda: text("agenda"),
    recurrence: text("recurrence"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("meetings_project_idx").on(table.projectId, table.startsAt),
    index("meetings_sprint_idx").on(table.sprintId),
  ],
);

export const meetingAttendees = pgTable(
  "meeting_attendees",
  {
    meetingId: uuid("meeting_id")
      .notNull()
      .references(() => meetings.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    required: boolean("required").default(true).notNull(),
    rsvp: text("rsvp").default("PENDING").notNull(),
  },
  (table) => [primaryKey({ columns: [table.meetingId, table.userId] })],
);

export const meetingNotes = pgTable("meeting_notes", {
  meetingId: uuid("meeting_id")
    .primaryKey()
    .references(() => meetings.id, { onDelete: "cascade" }),
  discussion: text("discussion"),
  decisions: text("decisions"),
  blockers: text("blockers"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const meetingActionItems = pgTable(
  "meeting_action_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    meetingId: uuid("meeting_id")
      .notNull()
      .references(() => meetings.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    ownerId: uuid("owner_id").references(() => user.id, { onDelete: "set null" }),
    dueDate: timestamp("due_date", { withTimezone: true }),
    convertedIssueId: uuid("converted_issue_id").references(() => issues.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("meeting_action_items_meeting_idx").on(table.meetingId)],
);

export const meetingIssues = pgTable(
  "meeting_issues",
  {
    meetingId: uuid("meeting_id")
      .notNull()
      .references(() => meetings.id, { onDelete: "cascade" }),
    issueId: uuid("issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.meetingId, table.issueId] })],
);

export const calendarConnections = pgTable(
  "calendar_connections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    accountEmail: text("account_email"),
    calendarId: text("calendar_id"),
    encryptedRefreshToken: text("encrypted_refresh_token"),
    encryptedAccessToken: text("encrypted_access_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    status: text("status").default("DISCONNECTED").notNull(),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("calendar_connections_user_provider_uidx").on(table.userId, table.provider)],
);

export const calendarEventMappings = pgTable(
  "calendar_event_mappings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    meetingId: uuid("meeting_id")
      .notNull()
      .references(() => meetings.id, { onDelete: "cascade" }),
    connectionId: uuid("connection_id").references(() => calendarConnections.id, {
      onDelete: "set null",
    }),
    provider: text("provider").notNull(),
    externalCalendarId: text("external_calendar_id"),
    externalEventId: text("external_event_id"),
    etag: text("etag"),
    syncStatus: text("sync_status").default("PENDING").notNull(),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    lastError: text("last_error"),
    retryCount: integer("retry_count").default(0).notNull(),
  },
  (table) => [
    uniqueIndex("calendar_event_mappings_meeting_provider_uidx").on(table.meetingId, table.provider),
    uniqueIndex("calendar_event_mappings_external_uidx").on(table.provider, table.externalEventId),
  ],
);
