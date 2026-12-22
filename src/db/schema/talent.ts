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
import { departments, designations, employees } from "./hrms";

const progress = (name: string) =>
  numeric(name, { precision: 5, scale: 2, mode: "string" });

export const reviewTemplates = pgTable(
  "review_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    ratingScaleMax: integer("rating_scale_max").default(5).notNull(),
    includeSelf: boolean("include_self").default(true).notNull(),
    includeManager: boolean("include_manager").default(true).notNull(),
    includePeer: boolean("include_peer").default(true).notNull(),
    includeUpward: boolean("include_upward").default(false).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex("review_templates_name_uidx").on(table.name)],
);

export const reviewTemplateQuestions = pgTable(
  "review_template_questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    templateId: uuid("template_id")
      .notNull()
      .references(() => reviewTemplates.id, { onDelete: "cascade" }),
    prompt: text("prompt").notNull(),
    kind: text("kind").notNull(),
    sortOrder: integer("sort_order").default(1).notNull(),
  },
  (table) => [index("review_template_questions_template_id_idx").on(table.templateId)],
);

export const performanceCycles = pgTable(
  "performance_cycles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    kind: text("kind").notNull(),
    templateId: uuid("template_id")
      .notNull()
      .references(() => reviewTemplates.id, { onDelete: "restrict" }),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    status: text("status").default("DRAFT").notNull(),
    openedAt: timestamp("opened_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("performance_cycles_name_uidx").on(table.name),
    index("performance_cycles_status_idx").on(table.status),
  ],
);

export const performanceReviews = pgTable(
  "performance_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cycleId: uuid("cycle_id")
      .notNull()
      .references(() => performanceCycles.id, { onDelete: "cascade" }),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    managerId: uuid("manager_id").references(() => employees.id, {
      onDelete: "set null",
    }),
    status: text("status").default("SELF_REVIEW").notNull(),
    overallRating: integer("overall_rating"),
    strengths: text("strengths"),
    improvements: text("improvements"),
    achievements: text("achievements"),
    developmentNotes: text("development_notes"),
    managerFeedback: text("manager_feedback"),
    employeeComments: text("employee_comments"),
    hrNotes: text("hr_notes"),
    finalizedAt: timestamp("finalized_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("performance_reviews_cycle_employee_uidx").on(
      table.cycleId,
      table.employeeId,
    ),
    index("performance_reviews_employee_id_idx").on(table.employeeId),
    index("performance_reviews_status_idx").on(table.status),
  ],
);

export const performanceReviewers = pgTable(
  "performance_reviewers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reviewId: uuid("review_id")
      .notNull()
      .references(() => performanceReviews.id, { onDelete: "cascade" }),
    reviewerEmployeeId: uuid("reviewer_employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    kind: text("kind").notNull(),
    status: text("status").default("PENDING").notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("performance_reviewers_review_reviewer_uidx").on(
      table.reviewId,
      table.reviewerEmployeeId,
    ),
    index("performance_reviewers_reviewer_idx").on(table.reviewerEmployeeId),
  ],
);

export const performanceResponses = pgTable(
  "performance_responses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reviewId: uuid("review_id")
      .notNull()
      .references(() => performanceReviews.id, { onDelete: "cascade" }),
    reviewerEmployeeId: uuid("reviewer_employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    reviewerRole: text("reviewer_role").notNull(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => reviewTemplateQuestions.id, { onDelete: "restrict" }),
    rating: integer("rating"),
    comment: text("comment"),
  },
  (table) => [
    uniqueIndex("performance_responses_review_reviewer_question_uidx").on(
      table.reviewId,
      table.reviewerEmployeeId,
      table.questionId,
    ),
  ],
);

export const objectives = pgTable(
  "objectives",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    level: text("level").notNull(),
    ownerEmployeeId: uuid("owner_employee_id").references(() => employees.id, {
      onDelete: "set null",
    }),
    departmentId: uuid("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    parentId: uuid("parent_id"),
    periodKind: text("period_kind").notNull(),
    year: integer("year").notNull(),
    quarter: integer("quarter"),
    status: text("status").default("DRAFT").notNull(),
    visibility: text("visibility").default("ORGANIZATION").notNull(),
    progress: progress("progress").default("0.00").notNull(),
    confidence: integer("confidence").default(50).notNull(),
    dueDate: date("due_date", { mode: "string" }),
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
    index("objectives_owner_idx").on(table.ownerEmployeeId),
    index("objectives_status_idx").on(table.status),
    index("objectives_parent_idx").on(table.parentId),
  ],
);

export const keyResults = pgTable(
  "key_results",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    objectiveId: uuid("objective_id")
      .notNull()
      .references(() => objectives.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    targetValue: numeric("target_value", { precision: 14, scale: 2, mode: "string" }).notNull(),
    currentValue: numeric("current_value", { precision: 14, scale: 2, mode: "string" })
      .default("0.00")
      .notNull(),
    unit: text("unit").default("%").notNull(),
    progress: progress("progress").default("0.00").notNull(),
  },
  (table) => [index("key_results_objective_id_idx").on(table.objectiveId)],
);

export const goalCheckins = pgTable(
  "goal_checkins",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    objectiveId: uuid("objective_id")
      .notNull()
      .references(() => objectives.id, { onDelete: "cascade" }),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    progress: progress("progress").notNull(),
    confidence: integer("confidence").notNull(),
    comment: text("comment"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("goal_checkins_objective_id_idx").on(table.objectiveId)],
);

export const goalComments = pgTable(
  "goal_comments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    objectiveId: uuid("objective_id")
      .notNull()
      .references(() => objectives.id, { onDelete: "cascade" }),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("goal_comments_objective_id_idx").on(table.objectiveId)],
);

export const courseCategories = pgTable(
  "course_categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
  },
  (table) => [uniqueIndex("course_categories_name_uidx").on(table.name)],
);

export const courses = pgTable(
  "courses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    categoryId: uuid("category_id").references(() => courseCategories.id, {
      onDelete: "set null",
    }),
    instructorName: text("instructor_name"),
    ownerEmployeeId: uuid("owner_employee_id").references(() => employees.id, {
      onDelete: "set null",
    }),
    delivery: text("delivery").notNull(),
    mandatory: boolean("mandatory").default(false).notNull(),
    externalUrl: text("external_url"),
    durationHours: numeric("duration_hours", { precision: 6, scale: 2, mode: "string" }),
    status: text("status").default("PUBLISHED").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("courses_status_idx").on(table.status)],
);

export const learningPaths = pgTable(
  "learning_paths",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    isActive: boolean("is_active").default(true).notNull(),
  },
  (table) => [uniqueIndex("learning_paths_name_uidx").on(table.name)],
);

export const learningPathCourses = pgTable(
  "learning_path_courses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pathId: uuid("path_id")
      .notNull()
      .references(() => learningPaths.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    sortOrder: integer("sort_order").default(1).notNull(),
  },
  (table) => [
    uniqueIndex("learning_path_courses_path_course_uidx").on(table.pathId, table.courseId),
  ],
);

export const courseEnrollments = pgTable(
  "course_enrollments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "restrict" }),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    status: text("status").default("ENROLLED").notNull(),
    progress: progress("progress").default("0.00").notNull(),
    score: integer("score"),
    enrolledAt: timestamp("enrolled_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("course_enrollments_course_employee_uidx").on(
      table.courseId,
      table.employeeId,
    ),
    index("course_enrollments_employee_id_idx").on(table.employeeId),
  ],
);

export const trainingSessions = pgTable(
  "training_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    location: text("location"),
    capacity: integer("capacity"),
  },
  (table) => [index("training_sessions_course_id_idx").on(table.courseId)],
);

export const certificates = pgTable(
  "certificates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => courseEnrollments.id, { onDelete: "cascade" }),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "restrict" }),
    issuedOn: date("issued_on", { mode: "string" }).notNull(),
    expiresOn: date("expires_on", { mode: "string" }),
  },
  (table) => [
    uniqueIndex("certificates_enrollment_uidx").on(table.enrollmentId),
    index("certificates_employee_id_idx").on(table.employeeId),
  ],
);

export const skills = pgTable(
  "skills",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    description: text("description"),
    isActive: boolean("is_active").default(true).notNull(),
  },
  (table) => [uniqueIndex("skills_name_uidx").on(table.name)],
);

export const employeeSkills = pgTable(
  "employee_skills",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    skillId: uuid("skill_id")
      .notNull()
      .references(() => skills.id, { onDelete: "restrict" }),
    level: integer("level").notNull(),
    assessedByEmployeeId: uuid("assessed_by_employee_id").references(() => employees.id, {
      onDelete: "set null",
    }),
    assessedOn: date("assessed_on", { mode: "string" }).notNull(),
    notes: text("notes"),
  },
  (table) => [
    uniqueIndex("employee_skills_employee_skill_uidx").on(table.employeeId, table.skillId),
  ],
);

export const careerPaths = pgTable(
  "career_paths",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    fromDesignationId: uuid("from_designation_id").references(() => designations.id, {
      onDelete: "set null",
    }),
    toDesignationId: uuid("to_designation_id").references(() => designations.id, {
      onDelete: "set null",
    }),
    description: text("description"),
    isActive: boolean("is_active").default(true).notNull(),
  },
  (table) => [uniqueIndex("career_paths_name_uidx").on(table.name)],
);

export const developmentPlans = pgTable(
  "development_plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    status: text("status").default("ACTIVE").notNull(),
    targetDate: date("target_date", { mode: "string" }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("development_plans_employee_id_idx").on(table.employeeId)],
);

export const developmentPlanItems = pgTable(
  "development_plan_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => developmentPlans.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    skillId: uuid("skill_id").references(() => skills.id, { onDelete: "set null" }),
    courseId: uuid("course_id").references(() => courses.id, { onDelete: "set null" }),
    status: text("status").default("OPEN").notNull(),
  },
  (table) => [index("development_plan_items_plan_id_idx").on(table.planId)],
);

export const criticalRoles = pgTable(
  "critical_roles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    designationId: uuid("designation_id").references(() => designations.id, {
      onDelete: "set null",
    }),
    departmentId: uuid("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    incumbentEmployeeId: uuid("incumbent_employee_id").references(() => employees.id, {
      onDelete: "set null",
    }),
    riskLevel: text("risk_level").default("MEDIUM").notNull(),
    notes: text("notes"),
    isActive: boolean("is_active").default(true).notNull(),
  },
  (table) => [uniqueIndex("critical_roles_title_uidx").on(table.title)],
);

export const successionCandidates = pgTable(
  "succession_candidates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    roleId: uuid("role_id")
      .notNull()
      .references(() => criticalRoles.id, { onDelete: "cascade" }),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    readiness: text("readiness").notNull(),
    notes: text("notes"),
  },
  (table) => [
    uniqueIndex("succession_candidates_role_employee_uidx").on(table.roleId, table.employeeId),
  ],
);
