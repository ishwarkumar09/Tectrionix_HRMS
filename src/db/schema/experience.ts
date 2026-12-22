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
import { employees } from "./hrms";

export const surveys = pgTable(
  "surveys",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    kind: text("kind").notNull(),
    status: text("status").default("DRAFT").notNull(),
    isAnonymous: boolean("is_anonymous").default(false).notNull(),
    opensOn: date("opens_on", { mode: "string" }),
    closesOn: date("closes_on", { mode: "string" }),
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
  (table) => [index("surveys_status_idx").on(table.status)],
);

export const surveyQuestions = pgTable(
  "survey_questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    surveyId: uuid("survey_id")
      .notNull()
      .references(() => surveys.id, { onDelete: "cascade" }),
    prompt: text("prompt").notNull(),
    kind: text("kind").notNull(),
    options: text("options"),
    sortOrder: integer("sort_order").default(1).notNull(),
  },
  (table) => [index("survey_questions_survey_id_idx").on(table.surveyId)],
);

export const surveyCompletions = pgTable(
  "survey_completions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    surveyId: uuid("survey_id")
      .notNull()
      .references(() => surveys.id, { onDelete: "cascade" }),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    submittedAt: timestamp("submitted_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("survey_completions_survey_employee_uidx").on(
      table.surveyId,
      table.employeeId,
    ),
  ],
);

export const surveyResponses = pgTable(
  "survey_responses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    surveyId: uuid("survey_id")
      .notNull()
      .references(() => surveys.id, { onDelete: "cascade" }),
    employeeId: uuid("employee_id").references(() => employees.id, {
      onDelete: "set null",
    }),
    submittedAt: timestamp("submitted_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("survey_responses_survey_id_idx").on(table.surveyId)],
);

export const surveyAnswers = pgTable(
  "survey_answers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    responseId: uuid("response_id")
      .notNull()
      .references(() => surveyResponses.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => surveyQuestions.id, { onDelete: "cascade" }),
    rating: integer("rating"),
    textValue: text("text_value"),
  },
  (table) => [
    uniqueIndex("survey_answers_response_question_uidx").on(
      table.responseId,
      table.questionId,
    ),
  ],
);

export const suggestions = pgTable(
  "suggestions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id").references(() => employees.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    isAnonymous: boolean("is_anonymous").default(false).notNull(),
    status: text("status").default("OPEN").notNull(),
    reviewNotes: text("review_notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("suggestions_status_idx").on(table.status)],
);

export const recognitionBadges = pgTable(
  "recognition_badges",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    isActive: boolean("is_active").default(true).notNull(),
  },
  (table) => [uniqueIndex("recognition_badges_name_uidx").on(table.name)],
);

export const recognitions = pgTable(
  "recognitions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    fromEmployeeId: uuid("from_employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    toEmployeeId: uuid("to_employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    badgeId: uuid("badge_id").references(() => recognitionBadges.id, {
      onDelete: "set null",
    }),
    message: text("message").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("recognitions_to_employee_idx").on(table.toEmployeeId),
    index("recognitions_from_employee_idx").on(table.fromEmployeeId),
  ],
);

export const announcements = pgTable(
  "announcements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    status: text("status").default("DRAFT").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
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
  (table) => [index("announcements_status_idx").on(table.status)],
);

export const polls = pgTable("polls", {
  id: uuid("id").defaultRandom().primaryKey(),
  question: text("question").notNull(),
  status: text("status").default("OPEN").notNull(),
  createdByUserId: uuid("created_by_user_id").references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const pollOptions = pgTable(
  "poll_options",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pollId: uuid("poll_id")
      .notNull()
      .references(() => polls.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    sortOrder: integer("sort_order").default(1).notNull(),
  },
  (table) => [index("poll_options_poll_id_idx").on(table.pollId)],
);

export const pollVotes = pgTable(
  "poll_votes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pollId: uuid("poll_id")
      .notNull()
      .references(() => polls.id, { onDelete: "cascade" }),
    optionId: uuid("option_id")
      .notNull()
      .references(() => pollOptions.id, { onDelete: "cascade" }),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("poll_votes_poll_employee_uidx").on(table.pollId, table.employeeId),
  ],
);

export const helpdeskCategories = pgTable(
  "helpdesk_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    queue: text("queue").default("HR").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
  },
  (table) => [uniqueIndex("helpdesk_categories_name_uidx").on(table.name)],
);

export const helpdeskSlaPolicies = pgTable(
  "helpdesk_sla_policies",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    priority: text("priority").notNull(),
    responseHours: integer("response_hours").notNull(),
    resolutionHours: integer("resolution_hours").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
  },
  (table) => [uniqueIndex("helpdesk_sla_policies_priority_uidx").on(table.priority)],
);

export const helpdeskTickets = pgTable(
  "helpdesk_tickets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ticketNumber: text("ticket_number").notNull(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    categoryId: uuid("category_id").references(() => helpdeskCategories.id, {
      onDelete: "set null",
    }),
    slaPolicyId: uuid("sla_policy_id").references(() => helpdeskSlaPolicies.id, {
      onDelete: "set null",
    }),
    assigneeEmployeeId: uuid("assignee_employee_id").references(() => employees.id, {
      onDelete: "set null",
    }),
    subject: text("subject").notNull(),
    description: text("description").notNull(),
    priority: text("priority").default("MEDIUM").notNull(),
    status: text("status").default("OPEN").notNull(),
    isConfidential: boolean("is_confidential").default(false).notNull(),
    responseDueAt: timestamp("response_due_at", { withTimezone: true }),
    resolutionDueAt: timestamp("resolution_due_at", { withTimezone: true }),
    firstRespondedAt: timestamp("first_responded_at", { withTimezone: true }),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    satisfactionRating: integer("satisfaction_rating"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("helpdesk_tickets_number_uidx").on(table.ticketNumber),
    index("helpdesk_tickets_employee_idx").on(table.employeeId),
    index("helpdesk_tickets_status_idx").on(table.status),
  ],
);

export const helpdeskComments = pgTable(
  "helpdesk_comments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => helpdeskTickets.id, { onDelete: "cascade" }),
    authorEmployeeId: uuid("author_employee_id").references(() => employees.id, {
      onDelete: "set null",
    }),
    body: text("body").notNull(),
    isInternal: boolean("is_internal").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("helpdesk_comments_ticket_idx").on(table.ticketId)],
);

export const helpdeskAttachments = pgTable(
  "helpdesk_attachments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => helpdeskTickets.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    storageKey: text("storage_key").notNull(),
    uploadedBy: uuid("uploaded_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("helpdesk_attachments_storage_key_uidx").on(table.storageKey),
  ],
);

export const knowledgeArticles = pgTable(
  "knowledge_articles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    category: text("category").default("General").notNull(),
    isFaq: boolean("is_faq").default(false).notNull(),
    status: text("status").default("DRAFT").notNull(),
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
  (table) => [index("knowledge_articles_status_idx").on(table.status)],
);

export const companyDocumentCategories = pgTable(
  "company_document_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
  },
  (table) => [uniqueIndex("company_document_categories_name_uidx").on(table.name)],
);

export const companyDocuments = pgTable(
  "company_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    categoryId: uuid("category_id").references(() => companyDocumentCategories.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    visibility: text("visibility").default("ORGANIZATION").notNull(),
    expiresOn: date("expires_on", { mode: "string" }),
    currentVersion: integer("current_version").default(1).notNull(),
    isArchived: boolean("is_archived").default(false).notNull(),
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
  (table) => [index("company_documents_category_idx").on(table.categoryId)],
);

export const companyDocumentVersions = pgTable(
  "company_document_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => companyDocuments.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    storageKey: text("storage_key").notNull(),
    uploadedBy: uuid("uploaded_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("company_document_versions_doc_version_uidx").on(
      table.documentId,
      table.version,
    ),
    uniqueIndex("company_document_versions_storage_key_uidx").on(table.storageKey),
  ],
);

export const documentTemplates = pgTable(
  "document_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    kind: text("kind").notNull(),
    body: text("body").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex("document_templates_name_uidx").on(table.name)],
);

export const generatedDocuments = pgTable(
  "generated_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    templateId: uuid("template_id").references(() => documentTemplates.id, {
      onDelete: "set null",
    }),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    storageKey: text("storage_key").notNull(),
    status: text("status").default("DRAFT").notNull(),
    signedName: text("signed_name"),
    signedAt: timestamp("signed_at", { withTimezone: true }),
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
    uniqueIndex("generated_documents_storage_key_uidx").on(table.storageKey),
    index("generated_documents_employee_idx").on(table.employeeId),
  ],
);

export const documentDownloadEvents = pgTable(
  "document_download_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    documentKind: text("document_kind").notNull(),
    documentId: uuid("document_id").notNull(),
    actorId: uuid("actor_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("document_download_events_document_idx").on(table.documentId)],
);
