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
import { employees } from "./hrms";

export type AttendanceBreakType = "LUNCH" | "SHORT" | "OTHER";

export type AttendanceBreakPolicy = {
  requireEndBreakBeforeCheckout: boolean;
  unpaidBreakTypes: AttendanceBreakType[];
  maxBreakMinutes: number | null;
};

export const DEFAULT_BREAK_POLICY: AttendanceBreakPolicy = {
  requireEndBreakBeforeCheckout: true,
  unpaidBreakTypes: ["LUNCH", "SHORT", "OTHER"],
  maxBreakMinutes: null,
};

export const attendancePolicies = pgTable("attendance_policies", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  timezone: text("timezone").notNull().default("Asia/Kolkata"),
  workStartTime: time("work_start_time").notNull(),
  workEndTime: time("work_end_time").notNull(),
  gracePeriodMinutes: integer("grace_period_minutes").default(0).notNull(),
  requiredWorkMinutes: integer("required_work_minutes").notNull(),
  halfDayThresholdMinutes: integer("half_day_threshold_minutes"),
  weekOffDays: jsonb("week_off_days").$type<number[]>().notNull().default([0, 6]),
  breakPolicy: jsonb("break_policy")
    .$type<AttendanceBreakPolicy>()
    .notNull()
    .default(DEFAULT_BREAK_POLICY),
  allowRemoteAttendance: boolean("allow_remote_attendance").default(true).notNull(),
  overtimeEnabled: boolean("overtime_enabled").default(false).notNull(),
  overtimeAfterMinutes: integer("overtime_after_minutes").default(0).notNull(),
  minOvertimeMinutes: integer("min_overtime_minutes").default(30).notNull(),
  overtimeRequiresApproval: boolean("overtime_requires_approval").default(true).notNull(),
  flexibleSchedule: boolean("flexible_schedule").default(false).notNull(),
  crossesMidnight: boolean("crosses_midnight").default(false).notNull(),
  correctionApprovalLevels: integer("correction_approval_levels").default(1).notNull(),
  requireCorrectionAttachment: boolean("require_correction_attachment")
    .default(false)
    .notNull(),
  allowedIpCidrs: jsonb("allowed_ip_cidrs").$type<string[]>().notNull().default([]),
  isDefault: boolean("is_default").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const employeeAttendancePolicies = pgTable(
  "employee_attendance_policies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    policyId: uuid("policy_id")
      .notNull()
      .references(() => attendancePolicies.id, { onDelete: "restrict" }),
    effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
    effectiveTo: date("effective_to", { mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("employee_attendance_policies_employee_idx").on(table.employeeId),
    index("employee_attendance_policies_policy_idx").on(table.policyId),
  ],
);

export const attendanceRecords = pgTable(
  "attendance_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    workDate: date("work_date", { mode: "string" }).notNull(),
    policyId: uuid("policy_id")
      .notNull()
      .references(() => attendancePolicies.id, { onDelete: "restrict" }),
    status: text("status").default("PENDING").notNull(),
    firstCheckInAt: timestamp("first_check_in_at", { withTimezone: true }),
    lastCheckOutAt: timestamp("last_check_out_at", { withTimezone: true }),
    totalWorkedMinutes: integer("total_worked_minutes").default(0).notNull(),
    totalBreakMinutes: integer("total_break_minutes").default(0).notNull(),
    lateByMinutes: integer("late_by_minutes").default(0).notNull(),
    earlyLeaveByMinutes: integer("early_leave_by_minutes").default(0).notNull(),
    overtimeMinutes: integer("overtime_minutes").default(0).notNull(),
    shiftId: uuid("shift_id"),
    workMode: text("work_mode").default("OFFICE").notNull(),
    source: text("source").default("WEB").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("attendance_records_employee_work_date_uidx").on(
      table.employeeId,
      table.workDate,
    ),
    index("attendance_records_work_date_idx").on(table.workDate),
    index("attendance_records_status_idx").on(table.status),
  ],
);

export const attendanceSessions = pgTable(
  "attendance_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    attendanceRecordId: uuid("attendance_record_id")
      .notNull()
      .references(() => attendanceRecords.id, { onDelete: "restrict" }),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    checkInAt: timestamp("check_in_at", { withTimezone: true }).notNull(),
    checkOutAt: timestamp("check_out_at", { withTimezone: true }),
    checkInSource: text("check_in_source").default("WEB").notNull(),
    checkOutSource: text("check_out_source"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("attendance_sessions_record_idx").on(table.attendanceRecordId),
    index("attendance_sessions_employee_idx").on(table.employeeId),
    uniqueIndex("attendance_sessions_one_open_per_employee_uidx")
      .on(table.employeeId)
      .where(sql`${table.checkOutAt} is null`),
  ],
);

export const attendanceBreaks = pgTable(
  "attendance_breaks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    attendanceSessionId: uuid("attendance_session_id")
      .notNull()
      .references(() => attendanceSessions.id, { onDelete: "restrict" }),
    breakType: text("break_type").default("SHORT").notNull(),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("attendance_breaks_session_idx").on(table.attendanceSessionId),
    uniqueIndex("attendance_breaks_one_open_per_session_uidx")
      .on(table.attendanceSessionId)
      .where(sql`${table.endAt} is null`),
  ],
);

export const attendanceCorrectionRequests = pgTable(
  "attendance_correction_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    attendanceRecordId: uuid("attendance_record_id").references(
      () => attendanceRecords.id,
      { onDelete: "restrict" },
    ),
    workDate: date("work_date", { mode: "string" }).notNull(),
    requestedCheckInAt: timestamp("requested_check_in_at", {
      withTimezone: true,
    }),
    requestedCheckOutAt: timestamp("requested_check_out_at", {
      withTimezone: true,
    }),
    reason: text("reason").notNull(),
    status: text("status").default("PENDING").notNull(),
    approvalStage: text("approval_stage").default("MANAGER").notNull(),
    attachmentStorageKey: text("attachment_storage_key"),
    attachmentFileName: text("attachment_file_name"),
    attachmentMimeType: text("attachment_mime_type"),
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
    index("attendance_correction_requests_employee_idx").on(table.employeeId),
    index("attendance_correction_requests_status_idx").on(table.status),
    index("attendance_correction_requests_work_date_idx").on(table.workDate),
  ],
);

export const attendancePoliciesRelations = relations(
  attendancePolicies,
  ({ many }) => ({
    assignments: many(employeeAttendancePolicies),
    records: many(attendanceRecords),
  }),
);

export const employeeAttendancePoliciesRelations = relations(
  employeeAttendancePolicies,
  ({ one }) => ({
    employee: one(employees, {
      fields: [employeeAttendancePolicies.employeeId],
      references: [employees.id],
    }),
    policy: one(attendancePolicies, {
      fields: [employeeAttendancePolicies.policyId],
      references: [attendancePolicies.id],
    }),
  }),
);

export const attendanceRecordsRelations = relations(
  attendanceRecords,
  ({ one, many }) => ({
    employee: one(employees, {
      fields: [attendanceRecords.employeeId],
      references: [employees.id],
    }),
    policy: one(attendancePolicies, {
      fields: [attendanceRecords.policyId],
      references: [attendancePolicies.id],
    }),
    sessions: many(attendanceSessions),
  }),
);

export const attendanceSessionsRelations = relations(
  attendanceSessions,
  ({ one, many }) => ({
    record: one(attendanceRecords, {
      fields: [attendanceSessions.attendanceRecordId],
      references: [attendanceRecords.id],
    }),
    employee: one(employees, {
      fields: [attendanceSessions.employeeId],
      references: [employees.id],
    }),
    breaks: many(attendanceBreaks),
  }),
);

export const attendanceBreaksRelations = relations(
  attendanceBreaks,
  ({ one }) => ({
    session: one(attendanceSessions, {
      fields: [attendanceBreaks.attendanceSessionId],
      references: [attendanceSessions.id],
    }),
  }),
);

export const attendanceCorrectionRequestsRelations = relations(
  attendanceCorrectionRequests,
  ({ one }) => ({
    employee: one(employees, {
      fields: [attendanceCorrectionRequests.employeeId],
      references: [employees.id],
    }),
    record: one(attendanceRecords, {
      fields: [attendanceCorrectionRequests.attendanceRecordId],
      references: [attendanceRecords.id],
    }),
    reviewer: one(user, {
      fields: [attendanceCorrectionRequests.reviewerId],
      references: [user.id],
    }),
  }),
);
