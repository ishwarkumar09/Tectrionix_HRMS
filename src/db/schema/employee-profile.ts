import { relations } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { employees } from "./hrms";

export const employeePersonalProfiles = pgTable("employee_personal_profiles", {
  employeeId: uuid("employee_id")
    .primaryKey()
    .references(() => employees.id, { onDelete: "cascade" }),
  dateOfBirth: date("date_of_birth", { mode: "string" }),
  gender: text("gender"),
  personalEmail: text("personal_email"),
  addressLine1: text("address_line1"),
  addressLine2: text("address_line2"),
  city: text("city"),
  state: text("state"),
  postalCode: text("postal_code"),
  country: text("country"),
  nationality: text("nationality"),
  emergencyContactName: text("emergency_contact_name"),
  emergencyContactPhone: text("emergency_contact_phone"),
  emergencyContactRelation: text("emergency_contact_relation"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const employeeProfessionalProfiles = pgTable(
  "employee_professional_profiles",
  {
    employeeId: uuid("employee_id")
      .primaryKey()
      .references(() => employees.id, { onDelete: "cascade" }),
    skills: jsonb("skills").$type<string[]>().notNull().default([]),
    qualifications: jsonb("qualifications").$type<string[]>().notNull().default([]),
    certifications: jsonb("certifications").$type<string[]>().notNull().default([]),
    languages: jsonb("languages").$type<string[]>().notNull().default([]),
    previousExperience: text("previous_experience"),
    jobDescription: text("job_description"),
    professionalInterests: text("professional_interests"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
);

export const employeeFinancialProfiles = pgTable(
  "employee_financial_profiles",
  {
    employeeId: uuid("employee_id")
      .primaryKey()
      .references(() => employees.id, { onDelete: "cascade" }),
    bankName: text("bank_name"),
    accountHolderName: text("account_holder_name"),
    accountNumber: text("account_number"),
    ifscCode: text("ifsc_code"),
    panNumber: text("pan_number"),
    taxRegime: text("tax_regime"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
);

export const employmentHistory = pgTable(
  "employment_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    eventType: text("event_type").notNull(),
    effectiveDate: date("effective_date", { mode: "string" }).notNull(),
    fromValue: text("from_value"),
    toValue: text("to_value"),
    notes: text("notes"),
    actorId: uuid("actor_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("employment_history_employee_idx").on(table.employeeId),
    index("employment_history_effective_idx").on(table.effectiveDate),
  ],
);

export const employeeDocuments = pgTable(
  "employee_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    category: text("category").notNull(),
    title: text("title").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    storageKey: text("storage_key").notNull(),
    expiresOn: date("expires_on", { mode: "string" }),
    uploadedBy: uuid("uploaded_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    isArchived: boolean("is_archived").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("employee_documents_employee_idx").on(table.employeeId),
    uniqueIndex("employee_documents_storage_key_uidx").on(table.storageKey),
  ],
);

export const profileCorrectionRequests = pgTable(
  "profile_correction_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    fieldName: text("field_name").notNull(),
    currentValue: text("current_value"),
    requestedValue: text("requested_value").notNull(),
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
    index("profile_correction_requests_employee_idx").on(table.employeeId),
    index("profile_correction_requests_status_idx").on(table.status),
  ],
);

export const employeePersonalProfilesRelations = relations(
  employeePersonalProfiles,
  ({ one }) => ({
    employee: one(employees, {
      fields: [employeePersonalProfiles.employeeId],
      references: [employees.id],
    }),
  }),
);

export const employmentHistoryRelations = relations(
  employmentHistory,
  ({ one }) => ({
    employee: one(employees, {
      fields: [employmentHistory.employeeId],
      references: [employees.id],
    }),
    actor: one(user, {
      fields: [employmentHistory.actorId],
      references: [user.id],
    }),
  }),
);

export const employeeDocumentsRelations = relations(
  employeeDocuments,
  ({ one }) => ({
    employee: one(employees, {
      fields: [employeeDocuments.employeeId],
      references: [employees.id],
    }),
  }),
);
