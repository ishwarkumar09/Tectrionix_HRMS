import { relations, sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { employees } from "./hrms";

const money = (name: string) =>
  numeric(name, { precision: 14, scale: 2, mode: "string" });

export const compensationStructures = pgTable(
  "compensation_structures",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex("compensation_structures_name_uidx").on(table.name)],
);

export const compensationComponents = pgTable(
  "compensation_components",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    structureId: uuid("structure_id")
      .notNull()
      .references(() => compensationStructures.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    kind: text("kind").notNull(),
    calcType: text("calc_type").notNull(),
    amount: money("amount"),
    percent: numeric("percent", { precision: 7, scale: 2, mode: "string" }),
    baseComponentCode: text("base_component_code"),
    sortOrder: integer("sort_order").default(1).notNull(),
  },
  (table) => [
    uniqueIndex("compensation_components_structure_code_uidx").on(
      table.structureId,
      table.code,
    ),
    index("compensation_components_structure_id_idx").on(table.structureId),
  ],
);

export const employeeCompensations = pgTable(
  "employee_compensations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    structureId: uuid("structure_id")
      .notNull()
      .references(() => compensationStructures.id, { onDelete: "restrict" }),
    annualCtc: money("annual_ctc").notNull(),
    monthlyGross: money("monthly_gross").notNull(),
    effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
    effectiveTo: date("effective_to", { mode: "string" }),
    status: text("status").default("ACTIVE").notNull(),
    notes: text("notes"),
    createdByUserId: uuid("created_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("employee_compensations_employee_id_idx").on(table.employeeId),
    index("employee_compensations_status_idx").on(table.status),
  ],
);

export const benefitPlans = pgTable(
  "benefit_plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    employeeContribution: money("employee_contribution").default("0.00").notNull(),
    employerContribution: money("employer_contribution").default("0.00").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex("benefit_plans_name_uidx").on(table.name)],
);

export const benefitEnrollments = pgTable(
  "benefit_enrollments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => benefitPlans.id, { onDelete: "restrict" }),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    status: text("status").default("ACTIVE").notNull(),
    startedOn: date("started_on", { mode: "string" }).notNull(),
    endedOn: date("ended_on", { mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("benefit_enrollments_employee_id_idx").on(table.employeeId),
    index("benefit_enrollments_plan_id_idx").on(table.planId),
  ],
);

export type StatutoryRuleConfig = {
  method: "PERCENT_OF_COMPONENT" | "PERCENT_OF_GROSS" | "FIXED";
  employeePercent?: string;
  employerPercent?: string;
  wageCeiling?: string;
  componentCode?: string;
  fixedAmount?: string;
};

export const statutoryRules = pgTable(
  "statutory_rules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    jurisdiction: text("jurisdiction").notNull(),
    version: integer("version").notNull(),
    effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
    effectiveTo: date("effective_to", { mode: "string" }),
    config: jsonb("config").$type<StatutoryRuleConfig>().notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("statutory_rules_code_version_uidx").on(table.code, table.version),
    index("statutory_rules_code_idx").on(table.code),
  ],
);

export const payrollPeriods = pgTable(
  "payroll_periods",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    year: integer("year").notNull(),
    month: integer("month").notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    status: text("status").default("DRAFT").notNull(),
    notes: text("notes"),
    previewedAt: timestamp("previewed_at", { withTimezone: true }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    reversedAt: timestamp("reversed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("payroll_periods_year_month_uidx").on(table.year, table.month),
    index("payroll_periods_status_idx").on(table.status),
  ],
);

export const payrollItems = pgTable(
  "payroll_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    periodId: uuid("period_id")
      .notNull()
      .references(() => payrollPeriods.id, { onDelete: "cascade" }),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    compensationId: uuid("compensation_id").references(
      () => employeeCompensations.id,
      { onDelete: "set null" },
    ),
    grossAmount: money("gross_amount").notNull(),
    deductionAmount: money("deduction_amount").notNull(),
    reimbursementAmount: money("reimbursement_amount").notNull(),
    netAmount: money("net_amount").notNull(),
    lopDays: numeric("lop_days", { precision: 6, scale: 2, mode: "string" })
      .default("0.00")
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("payroll_items_period_employee_uidx").on(
      table.periodId,
      table.employeeId,
    ),
    index("payroll_items_employee_id_idx").on(table.employeeId),
  ],
);

export const payrollItemLines = pgTable(
  "payroll_item_lines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    itemId: uuid("item_id")
      .notNull()
      .references(() => payrollItems.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    kind: text("kind").notNull(),
    amount: money("amount").notNull(),
    sortOrder: integer("sort_order").default(1).notNull(),
  },
  (table) => [index("payroll_item_lines_item_id_idx").on(table.itemId)],
);

export const payslips = pgTable(
  "payslips",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    periodId: uuid("period_id")
      .notNull()
      .references(() => payrollPeriods.id, { onDelete: "restrict" }),
    itemId: uuid("item_id").references(() => payrollItems.id, {
      onDelete: "set null",
    }),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    status: text("status").default("ISSUED").notNull(),
    grossAmount: money("gross_amount").notNull(),
    deductionAmount: money("deduction_amount").notNull(),
    reimbursementAmount: money("reimbursement_amount").notNull(),
    netAmount: money("net_amount").notNull(),
    lopDays: numeric("lop_days", { precision: 6, scale: 2, mode: "string" })
      .default("0.00")
      .notNull(),
    issuedAt: timestamp("issued_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("payslips_period_employee_issued_uidx")
      .on(table.periodId, table.employeeId)
      .where(sql`${table.status} = 'ISSUED'`),
    index("payslips_employee_id_idx").on(table.employeeId),
    index("payslips_period_id_idx").on(table.periodId),
  ],
);

export const payslipLines = pgTable(
  "payslip_lines",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    payslipId: uuid("payslip_id")
      .notNull()
      .references(() => payslips.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    kind: text("kind").notNull(),
    amount: money("amount").notNull(),
    sortOrder: integer("sort_order").default(1).notNull(),
  },
  (table) => [index("payslip_lines_payslip_id_idx").on(table.payslipId)],
);

export const expenseCategories = pgTable(
  "expense_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
  },
  (table) => [uniqueIndex("expense_categories_code_uidx").on(table.code)],
);

export const expenseClaims = pgTable(
  "expense_claims",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    status: text("status").default("SUBMITTED").notNull(),
    totalAmount: money("total_amount").notNull(),
    incurredOn: date("incurred_on", { mode: "string" }).notNull(),
    notes: text("notes"),
    receiptStorageKey: text("receipt_storage_key"),
    receiptFileName: text("receipt_file_name"),
    receiptMimeType: text("receipt_mime_type"),
    reviewedByUserId: uuid("reviewed_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    reviewNote: text("review_note"),
    payrollPeriodId: uuid("payroll_period_id").references(() => payrollPeriods.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("expense_claims_employee_id_idx").on(table.employeeId),
    index("expense_claims_status_idx").on(table.status),
  ],
);

export const expenseClaimItems = pgTable(
  "expense_claim_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    claimId: uuid("claim_id")
      .notNull()
      .references(() => expenseClaims.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => expenseCategories.id, { onDelete: "restrict" }),
    description: text("description").notNull(),
    amount: money("amount").notNull(),
  },
  (table) => [index("expense_claim_items_claim_id_idx").on(table.claimId)],
);

export const travelRequests = pgTable(
  "travel_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    destination: text("destination").notNull(),
    purpose: text("purpose").notNull(),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    estimatedAmount: money("estimated_amount").notNull(),
    status: text("status").default("SUBMITTED").notNull(),
    reviewedByUserId: uuid("reviewed_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    reviewNote: text("review_note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("travel_requests_employee_id_idx").on(table.employeeId),
    index("travel_requests_status_idx").on(table.status),
  ],
);

export const compensationStructuresRelations = relations(
  compensationStructures,
  ({ many }) => ({
    components: many(compensationComponents),
    assignments: many(employeeCompensations),
  }),
);

export const compensationComponentsRelations = relations(
  compensationComponents,
  ({ one }) => ({
    structure: one(compensationStructures, {
      fields: [compensationComponents.structureId],
      references: [compensationStructures.id],
    }),
  }),
);
