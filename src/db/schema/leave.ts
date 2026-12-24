import { relations } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { departments, employees } from "./hrms";

export const leaveTypes = pgTable(
  "leave_types",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    code: text("code").notNull(),
    description: text("description"),
    isPaid: boolean("is_paid").default(true).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    requiresApproval: boolean("requires_approval").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex("leave_types_code_uidx").on(table.code)],
);

export const leavePolicies = pgTable(
  "leave_policies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    leaveTypeId: uuid("leave_type_id")
      .notNull()
      .references(() => leaveTypes.id, { onDelete: "restrict" }),
    annualAllowance: numeric("annual_allowance", {
      precision: 8,
      scale: 2,
      mode: "number",
    }).notNull(),
    carryForwardLimit: numeric("carry_forward_limit", {
      precision: 8,
      scale: 2,
      mode: "number",
    })
      .default(0)
      .notNull(),
    allowNegativeBalance: boolean("allow_negative_balance")
      .default(false)
      .notNull(),
    halfDayAllowed: boolean("half_day_allowed").default(false).notNull(),
    requiresReason: boolean("requires_reason").default(true).notNull(),
    minNoticeDays: integer("min_notice_days").default(0).notNull(),
    maxDurationDays: numeric("max_duration_days", {
      precision: 8,
      scale: 2,
      mode: "number",
    }),
    sandwichPolicy: boolean("sandwich_policy").default(false).notNull(),
    probationRestricted: boolean("probation_restricted").default(false).notNull(),
    requiresAttachment: boolean("requires_attachment").default(false).notNull(),
    approvalLevels: integer("approval_levels").default(1).notNull(),
    accrualType: text("accrual_type").default("ANNUAL").notNull(),
    effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
    effectiveTo: date("effective_to", { mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("leave_policies_type_idx").on(table.leaveTypeId)],
);

export const employeeLeaveBalances = pgTable(
  "employee_leave_balances",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    leavePolicyId: uuid("leave_policy_id")
      .notNull()
      .references(() => leavePolicies.id, { onDelete: "restrict" }),
    periodYear: integer("period_year").notNull(),
    openingBalance: numeric("opening_balance", {
      precision: 8,
      scale: 2,
      mode: "number",
    })
      .default(0)
      .notNull(),
    accrued: numeric("accrued", { precision: 8, scale: 2, mode: "number" })
      .default(0)
      .notNull(),
    used: numeric("used", { precision: 8, scale: 2, mode: "number" })
      .default(0)
      .notNull(),
    adjusted: numeric("adjusted", { precision: 8, scale: 2, mode: "number" })
      .default(0)
      .notNull(),
    available: numeric("available", { precision: 8, scale: 2, mode: "number" })
      .default(0)
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("employee_leave_balances_employee_policy_year_uidx").on(
      table.employeeId,
      table.leavePolicyId,
      table.periodYear,
    ),
    index("employee_leave_balances_employee_idx").on(table.employeeId),
  ],
);

export const leaveRequests = pgTable(
  "leave_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    leaveTypeId: uuid("leave_type_id")
      .notNull()
      .references(() => leaveTypes.id, { onDelete: "restrict" }),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    duration: numeric("duration", {
      precision: 8,
      scale: 2,
      mode: "number",
    }).notNull(),
    isHalfDay: boolean("is_half_day").default(false).notNull(),
    halfDayPeriod: text("half_day_period"),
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
    index("leave_requests_employee_idx").on(table.employeeId),
    index("leave_requests_status_idx").on(table.status),
    index("leave_requests_dates_idx").on(table.startDate, table.endDate),
  ],
);

export const holidays = pgTable(
  "holidays",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    holidayDate: date("holiday_date", { mode: "string" }).notNull(),
    scope: text("scope").default("ORGANIZATION").notNull(),
    departmentId: uuid("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    officeId: uuid("office_id"),
    isOptional: boolean("is_optional").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("holidays_date_idx").on(table.holidayDate),
    index("holidays_department_idx").on(table.departmentId),
  ],
);

export const leaveBlackoutDates = pgTable(
  "leave_blackout_dates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    leavePolicyId: uuid("leave_policy_id")
      .notNull()
      .references(() => leavePolicies.id, { onDelete: "cascade" }),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    reason: text("reason").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("leave_blackout_dates_policy_idx").on(table.leavePolicyId)],
);

export const leaveBalanceTransactions = pgTable(
  "leave_balance_transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    leaveRequestId: uuid("leave_request_id").references(() => leaveRequests.id, {
      onDelete: "restrict",
    }),
    leavePolicyId: uuid("leave_policy_id")
      .notNull()
      .references(() => leavePolicies.id, { onDelete: "restrict" }),
    transactionType: text("transaction_type").notNull(),
    amount: numeric("amount", {
      precision: 8,
      scale: 2,
      mode: "number",
    }).notNull(),
    description: text("description"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("leave_balance_transactions_employee_idx").on(table.employeeId),
    uniqueIndex("leave_balance_transactions_request_type_uidx").on(
      table.leaveRequestId,
      table.transactionType,
    ),
  ],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    message: text("message").notNull(),
    entityType: text("entity_type"),
    entityId: uuid("entity_id"),
    dedupeKey: text("dedupe_key"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("notifications_user_read_idx").on(table.userId, table.readAt),
    uniqueIndex("notifications_user_dedupe_uidx").on(table.userId, table.dedupeKey),
  ],
);

export const emailOutbox = pgTable(
  "email_outbox",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    toEmail: text("to_email").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    type: text("type").notNull(),
    entityType: text("entity_type"),
    entityId: uuid("entity_id"),
    dedupeKey: text("dedupe_key").notNull(),
    status: text("status").default("LOGGED").notNull(),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }),
  },
  (table) => [
    index("email_outbox_user_created_idx").on(table.userId, table.createdAt),
    uniqueIndex("email_outbox_user_dedupe_uidx").on(table.userId, table.dedupeKey),
  ],
);

export const leaveTypesRelations = relations(leaveTypes, ({ many }) => ({
  policies: many(leavePolicies),
  requests: many(leaveRequests),
}));

export const leavePoliciesRelations = relations(leavePolicies, ({ one, many }) => ({
  leaveType: one(leaveTypes, {
    fields: [leavePolicies.leaveTypeId],
    references: [leaveTypes.id],
  }),
  balances: many(employeeLeaveBalances),
}));

export const employeeLeaveBalancesRelations = relations(
  employeeLeaveBalances,
  ({ one }) => ({
    employee: one(employees, {
      fields: [employeeLeaveBalances.employeeId],
      references: [employees.id],
    }),
    policy: one(leavePolicies, {
      fields: [employeeLeaveBalances.leavePolicyId],
      references: [leavePolicies.id],
    }),
  }),
);

export const leaveRequestsRelations = relations(leaveRequests, ({ one }) => ({
  employee: one(employees, {
    fields: [leaveRequests.employeeId],
    references: [employees.id],
  }),
  leaveType: one(leaveTypes, {
    fields: [leaveRequests.leaveTypeId],
    references: [leaveTypes.id],
  }),
  reviewer: one(user, {
    fields: [leaveRequests.reviewerId],
    references: [user.id],
  }),
}));
