import { relations, sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { departments, employees } from "./hrms";

export const SHIFT_CATEGORIES = [
  "GENERAL",
  "MORNING",
  "EVENING",
  "NIGHT",
  "FLEXIBLE",
  "SPLIT",
  "ROTATIONAL",
] as const;

export const shifts = pgTable(
  "shifts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    code: text("code").notNull(),
    category: text("category").default("GENERAL").notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    crossesMidnight: boolean("crosses_midnight").default(false).notNull(),
    breakMinutes: integer("break_minutes").default(0).notNull(),
    weekOffDays: jsonb("week_off_days").$type<number[]>().notNull().default([0, 6]),
    overtimeEligible: boolean("overtime_eligible").default(true).notNull(),
    minStaffing: integer("min_staffing").default(0).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex("shifts_code_uidx").on(table.code)],
);

export const shiftAssignments = pgTable(
  "shift_assignments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    shiftId: uuid("shift_id")
      .notNull()
      .references(() => shifts.id, { onDelete: "restrict" }),
    employeeId: uuid("employee_id").references(() => employees.id, {
      onDelete: "restrict",
    }),
    departmentId: uuid("department_id").references(() => departments.id, {
      onDelete: "restrict",
    }),
    effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
    effectiveTo: date("effective_to", { mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("shift_assignments_employee_idx").on(table.employeeId),
    index("shift_assignments_department_idx").on(table.departmentId),
    index("shift_assignments_shift_idx").on(table.shiftId),
  ],
);

export const shiftRosterDays = pgTable(
  "shift_roster_days",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    workDate: date("work_date", { mode: "string" }).notNull(),
    shiftId: uuid("shift_id")
      .notNull()
      .references(() => shifts.id, { onDelete: "restrict" }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("shift_roster_days_employee_date_uidx").on(
      table.employeeId,
      table.workDate,
    ),
    index("shift_roster_days_date_idx").on(table.workDate),
  ],
);

export const shiftSwapRequests = pgTable(
  "shift_swap_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requesterEmployeeId: uuid("requester_employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    targetEmployeeId: uuid("target_employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    requesterDate: date("requester_date", { mode: "string" }).notNull(),
    targetDate: date("target_date", { mode: "string" }).notNull(),
    requesterShiftId: uuid("requester_shift_id").references(() => shifts.id, {
      onDelete: "restrict",
    }),
    targetShiftId: uuid("target_shift_id").references(() => shifts.id, {
      onDelete: "restrict",
    }),
    reason: text("reason").notNull(),
    status: text("status").default("PENDING").notNull(),
    reviewerId: uuid("reviewer_id").references(() => user.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewComment: text("review_comment"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("shift_swap_requests_requester_idx").on(table.requesterEmployeeId),
    index("shift_swap_requests_status_idx").on(table.status),
  ],
);

export const overtimeRequests = pgTable(
  "overtime_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    workDate: date("work_date", { mode: "string" }).notNull(),
    minutes: integer("minutes").notNull(),
    reason: text("reason").notNull(),
    status: text("status").default("PENDING").notNull(),
    reviewerId: uuid("reviewer_id").references(() => user.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewComment: text("review_comment"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("overtime_requests_employee_idx").on(table.employeeId),
    index("overtime_requests_status_idx").on(table.status),
    uniqueIndex("overtime_requests_employee_date_pending_uidx")
      .on(table.employeeId, table.workDate)
      .where(sql`${table.status} in ('PENDING', 'APPROVED')`),
  ],
);

export const timesheets = pgTable(
  "timesheets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    periodStart: date("period_start", { mode: "string" }).notNull(),
    periodEnd: date("period_end", { mode: "string" }).notNull(),
    status: text("status").default("DRAFT").notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    reviewerId: uuid("reviewer_id").references(() => user.id, {
      onDelete: "set null",
    }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewComment: text("review_comment"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("timesheets_employee_period_uidx").on(
      table.employeeId,
      table.periodStart,
      table.periodEnd,
    ),
    index("timesheets_status_idx").on(table.status),
  ],
);

export const shiftsRelations = relations(shifts, ({ many }) => ({
  assignments: many(shiftAssignments),
  rosterDays: many(shiftRosterDays),
}));

export const shiftAssignmentsRelations = relations(shiftAssignments, ({ one }) => ({
  shift: one(shifts, {
    fields: [shiftAssignments.shiftId],
    references: [shifts.id],
  }),
  employee: one(employees, {
    fields: [shiftAssignments.employeeId],
    references: [employees.id],
  }),
  department: one(departments, {
    fields: [shiftAssignments.departmentId],
    references: [departments.id],
  }),
}));
