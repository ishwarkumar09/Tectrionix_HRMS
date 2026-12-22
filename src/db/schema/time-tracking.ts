import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { employees } from "./hrms";
import { issues } from "./projects";

export const TIME_ENTRY_SOURCES = ["TIMER", "MANUAL"] as const;
export type TimeEntrySource = (typeof TIME_ENTRY_SOURCES)[number];

export const TIME_ENTRY_STATUSES = ["RUNNING", "COMPLETED", "VOIDED"] as const;
export type TimeEntryStatus = (typeof TIME_ENTRY_STATUSES)[number];

export const timeEntries = pgTable(
  "time_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    issueId: uuid("issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "restrict" }),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    durationMinutes: integer("duration_minutes"),
    description: text("description"),
    source: text("source").notNull(),
    status: text("status").notNull(),
    billable: boolean("billable").default(true).notNull(),
    timesheetId: uuid("timesheet_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("time_entries_employee_idx").on(table.employeeId),
    index("time_entries_issue_idx").on(table.issueId),
    index("time_entries_started_idx").on(table.startedAt),
    index("time_entries_status_idx").on(table.status),
    uniqueIndex("time_entries_one_running_per_employee_uidx")
      .on(table.employeeId)
      .where(sql`${table.status} = 'RUNNING'`),
  ],
);
