import { relations } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { departments, designations, employees } from "./hrms";

export const jobRequisitions = pgTable(
  "job_requisitions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    departmentId: uuid("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    designationId: uuid("designation_id").references(() => designations.id, {
      onDelete: "set null",
    }),
    openings: integer("openings").default(1).notNull(),
    employmentType: text("employment_type").notNull(),
    workLocation: text("work_location").default("OFFICE").notNull(),
    reason: text("reason"),
    status: text("status").default("DRAFT").notNull(),
    requestedByEmployeeId: uuid("requested_by_employee_id").references(
      () => employees.id,
      { onDelete: "set null" },
    ),
    hiringManagerId: uuid("hiring_manager_id").references(() => employees.id, {
      onDelete: "set null",
    }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("job_requisitions_status_idx").on(table.status),
    index("job_requisitions_department_id_idx").on(table.departmentId),
  ],
);

export const jobPostings = pgTable(
  "job_postings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    requisitionId: uuid("requisition_id")
      .notNull()
      .references(() => jobRequisitions.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    description: text("description").notNull(),
    status: text("status").default("DRAFT").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    closesOn: date("closes_on", { mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("job_postings_requisition_id_idx").on(table.requisitionId),
    index("job_postings_status_idx").on(table.status),
  ],
);

export const candidates = pgTable(
  "candidates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    source: text("source"),
    resumeStorageKey: text("resume_storage_key"),
    resumeFileName: text("resume_file_name"),
    resumeMimeType: text("resume_mime_type"),
    hiredEmployeeId: uuid("hired_employee_id").references(() => employees.id, {
      onDelete: "set null",
    }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("candidates_email_uidx").on(table.email),
    uniqueIndex("candidates_hired_employee_id_uidx").on(table.hiredEmployeeId),
  ],
);

export const candidateApplications = pgTable(
  "candidate_applications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    candidateId: uuid("candidate_id")
      .notNull()
      .references(() => candidates.id, { onDelete: "cascade" }),
    postingId: uuid("posting_id")
      .notNull()
      .references(() => jobPostings.id, { onDelete: "restrict" }),
    stage: text("stage").default("APPLIED").notNull(),
    appliedOn: date("applied_on", { mode: "string" }).notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("candidate_applications_candidate_posting_uidx").on(
      table.candidateId,
      table.postingId,
    ),
    index("candidate_applications_stage_idx").on(table.stage),
    index("candidate_applications_posting_id_idx").on(table.postingId),
  ],
);

export const applicationEvents = pgTable(
  "application_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => candidateApplications.id, { onDelete: "cascade" }),
    fromStage: text("from_stage"),
    toStage: text("to_stage").notNull(),
    notes: text("notes"),
    actorId: uuid("actor_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("application_events_application_id_idx").on(table.applicationId)],
);

export const interviews = pgTable(
  "interviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => candidateApplications.id, { onDelete: "cascade" }),
    interviewerEmployeeId: uuid("interviewer_employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    mode: text("mode").default("VIDEO").notNull(),
    status: text("status").default("SCHEDULED").notNull(),
    location: text("location"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("interviews_application_id_idx").on(table.applicationId),
    index("interviews_interviewer_employee_id_idx").on(table.interviewerEmployeeId),
    index("interviews_status_idx").on(table.status),
  ],
);

export const interviewFeedback = pgTable(
  "interview_feedback",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    interviewId: uuid("interview_id")
      .notNull()
      .references(() => interviews.id, { onDelete: "cascade" }),
    recommendation: text("recommendation").notNull(),
    rating: integer("rating").notNull(),
    comments: text("comments"),
    submittedByEmployeeId: uuid("submitted_by_employee_id").references(
      () => employees.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex("interview_feedback_interview_id_uidx").on(table.interviewId)],
);

export const jobOffers = pgTable(
  "job_offers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => candidateApplications.id, { onDelete: "restrict" }),
    candidateId: uuid("candidate_id")
      .notNull()
      .references(() => candidates.id, { onDelete: "restrict" }),
    status: text("status").default("DRAFT").notNull(),
    jobTitle: text("job_title").notNull(),
    joiningDate: date("joining_date", { mode: "string" }).notNull(),
    employmentType: text("employment_type").notNull(),
    probationMonths: integer("probation_months").default(3).notNull(),
    compensationNote: text("compensation_note"),
    letterStorageKey: text("letter_storage_key"),
    letterFileName: text("letter_file_name"),
    letterMimeType: text("letter_mime_type"),
    hiredEmployeeId: uuid("hired_employee_id").references(() => employees.id, {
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
    index("job_offers_application_id_idx").on(table.applicationId),
    index("job_offers_status_idx").on(table.status),
    uniqueIndex("job_offers_hired_employee_id_uidx").on(table.hiredEmployeeId),
  ],
);

export const onboardingTemplates = pgTable("onboarding_templates", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  isDefault: boolean("is_default").default(false).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const onboardingTemplateTasks = pgTable(
  "onboarding_template_tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    templateId: uuid("template_id")
      .notNull()
      .references(() => onboardingTemplates.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    ownerRole: text("owner_role").notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
    dueOffsetDays: integer("due_offset_days").default(7).notNull(),
  },
  (table) => [index("onboarding_template_tasks_template_id_idx").on(table.templateId)],
);

export const onboardingCases = pgTable(
  "onboarding_cases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    candidateId: uuid("candidate_id").references(() => candidates.id, {
      onDelete: "set null",
    }),
    templateId: uuid("template_id").references(() => onboardingTemplates.id, {
      onDelete: "set null",
    }),
    status: text("status").default("IN_PROGRESS").notNull(),
    startedOn: date("started_on", { mode: "string" }).notNull(),
    completedOn: date("completed_on", { mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("onboarding_cases_employee_id_uidx").on(table.employeeId),
    index("onboarding_cases_status_idx").on(table.status),
  ],
);

export const onboardingTasks = pgTable(
  "onboarding_tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => onboardingCases.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    ownerRole: text("owner_role").notNull(),
    ownerEmployeeId: uuid("owner_employee_id").references(() => employees.id, {
      onDelete: "set null",
    }),
    dueDate: date("due_date", { mode: "string" }),
    status: text("status").default("PENDING").notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    completedByEmployeeId: uuid("completed_by_employee_id").references(
      () => employees.id,
      { onDelete: "set null" },
    ),
    sortOrder: integer("sort_order").default(0).notNull(),
  },
  (table) => [
    index("onboarding_tasks_case_id_idx").on(table.caseId),
    index("onboarding_tasks_owner_employee_id_idx").on(table.ownerEmployeeId),
  ],
);

export const probationReviews = pgTable(
  "probation_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    reviewDate: date("review_date", { mode: "string" }).notNull(),
    recommendation: text("recommendation").notNull(),
    extendTo: date("extend_to", { mode: "string" }),
    notes: text("notes"),
    status: text("status").default("SUBMITTED").notNull(),
    submittedByEmployeeId: uuid("submitted_by_employee_id").references(
      () => employees.id,
      { onDelete: "set null" },
    ),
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
    index("probation_reviews_employee_id_idx").on(table.employeeId),
    index("probation_reviews_status_idx").on(table.status),
  ],
);

export const exitRequests = pgTable(
  "exit_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    kind: text("kind").notNull(),
    status: text("status").default("PENDING_MANAGER").notNull(),
    reason: text("reason").notNull(),
    lastWorkingDay: date("last_working_day", { mode: "string" }).notNull(),
    requestedByEmployeeId: uuid("requested_by_employee_id").references(
      () => employees.id,
      { onDelete: "set null" },
    ),
    managerNote: text("manager_note"),
    hrNote: text("hr_note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("exit_requests_employee_id_idx").on(table.employeeId),
    index("exit_requests_status_idx").on(table.status),
  ],
);

export const exitClearanceItems = pgTable(
  "exit_clearance_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    exitRequestId: uuid("exit_request_id")
      .notNull()
      .references(() => exitRequests.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    ownerRole: text("owner_role").notNull(),
    status: text("status").default("PENDING").notNull(),
    notes: text("notes"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    sortOrder: integer("sort_order").default(0).notNull(),
  },
  (table) => [index("exit_clearance_items_exit_request_id_idx").on(table.exitRequestId)],
);

export const exitInterviews = pgTable(
  "exit_interviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    exitRequestId: uuid("exit_request_id")
      .notNull()
      .references(() => exitRequests.id, { onDelete: "cascade" }),
    conductedOn: date("conducted_on", { mode: "string" }).notNull(),
    interviewerEmployeeId: uuid("interviewer_employee_id").references(
      () => employees.id,
      { onDelete: "set null" },
    ),
    wouldRecommend: boolean("would_recommend"),
    reasonForLeaving: text("reason_for_leaving"),
    feedback: text("feedback"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex("exit_interviews_exit_request_id_uidx").on(table.exitRequestId)],
);

export const jobRequisitionsRelations = relations(jobRequisitions, ({ one, many }) => ({
  department: one(departments, {
    fields: [jobRequisitions.departmentId],
    references: [departments.id],
  }),
  designation: one(designations, {
    fields: [jobRequisitions.designationId],
    references: [designations.id],
  }),
  postings: many(jobPostings),
}));

export const jobPostingsRelations = relations(jobPostings, ({ one, many }) => ({
  requisition: one(jobRequisitions, {
    fields: [jobPostings.requisitionId],
    references: [jobRequisitions.id],
  }),
  applications: many(candidateApplications),
}));
