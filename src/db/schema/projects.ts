import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { departments } from "./hrms";
import { businessUnits } from "./organization";

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    key: text("key").notNull(),
    description: text("description"),
    issueCounter: integer("issue_counter").default(0).notNull(),
    leadId: uuid("lead_id").references(() => user.id, { onDelete: "set null" }),
    status: text("status").default("ACTIVE").notNull(),
    projectType: text("project_type").default("SOFTWARE").notNull(),
    category: text("category"),
    visibility: text("visibility").default("MEMBERS").notNull(),
    methodology: text("methodology").default("SCRUM").notNull(),
    priority: text("priority").default("MEDIUM").notNull(),
    startDate: date("start_date", { mode: "string" }),
    targetEndDate: date("target_end_date", { mode: "string" }),
    deadline: date("deadline", { mode: "string" }),
    ownerId: uuid("owner_id").references(() => user.id, { onDelete: "set null" }),
    managerId: uuid("manager_id").references(() => user.id, { onDelete: "set null" }),
    productOwnerId: uuid("product_owner_id").references(() => user.id, {
      onDelete: "set null",
    }),
    scrumMasterId: uuid("scrum_master_id").references(() => user.id, {
      onDelete: "set null",
    }),
    departmentId: uuid("department_id").references(() => departments.id, {
      onDelete: "set null",
    }),
    businessUnitId: uuid("business_unit_id").references(() => businessUnits.id, {
      onDelete: "set null",
    }),
    budget: numeric("budget", { precision: 14, scale: 2, mode: "string" }),
    currency: text("currency").default("INR").notNull(),
    plannedEffortMinutes: integer("planned_effort_minutes"),
    defaultSprintDays: integer("default_sprint_days").default(14).notNull(),
    estimationMethod: text("estimation_method").default("STORY_POINTS").notNull(),
    capacityAggregation: text("capacity_aggregation").default("ALL_ISSUES").notNull(),
    dailyHours: integer("daily_hours").default(8).notNull(),
    templateId: uuid("template_id"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("projects_key_uidx").on(table.key),
    index("projects_status_idx").on(table.status),
    index("projects_lead_idx").on(table.leadId),
    index("projects_department_idx").on(table.departmentId),
  ],
);

export const projectMembers = pgTable(
  "project_members",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.projectId, table.userId] }),
    index("project_members_user_idx").on(table.userId),
  ],
);

export const workflowStatuses = pgTable(
  "workflow_statuses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: text("category").notNull(),
    orderIndex: integer("order_index").notNull(),
    color: text("color"),
  },
  (table) => [
    uniqueIndex("workflow_statuses_project_name_uidx").on(
      table.projectId,
      table.name,
    ),
    index("workflow_statuses_project_idx").on(table.projectId),
  ],
);

export const sprints = pgTable(
  "sprints",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    goal: text("goal"),
    description: text("description"),
    ownerId: uuid("owner_id").references(() => user.id, { onDelete: "set null" }),
    startDate: date("start_date", { mode: "string" }),
    endDate: date("end_date", { mode: "string" }),
    durationDays: integer("duration_days"),
    estimationMethod: text("estimation_method").default("STORY_POINTS").notNull(),
    planningNotes: text("planning_notes"),
    capacityPoints: integer("capacity_points").default(40).notNull(),
    status: text("status").default("PLANNED").notNull(),
    committedPoints: integer("committed_points"),
    completedPoints: integer("completed_points"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("sprints_project_idx").on(table.projectId),
    uniqueIndex("sprints_one_active_per_project_uidx")
      .on(table.projectId)
      .where(sql`${table.status} = 'ACTIVE'`),
  ],
);

export const issues = pgTable(
  "issues",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    issueKey: text("issue_key").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    type: text("type").notNull(),
    priority: text("priority").default("MEDIUM").notNull(),
    statusId: uuid("status_id")
      .notNull()
      .references(() => workflowStatuses.id, { onDelete: "restrict" }),
    sprintId: uuid("sprint_id").references(() => sprints.id, {
      onDelete: "set null",
    }),
    parentId: uuid("parent_id").references((): AnyPgColumn => issues.id, {
      onDelete: "restrict",
    }),
    assigneeId: uuid("assignee_id").references(() => user.id, {
      onDelete: "set null",
    }),
    reporterId: uuid("reporter_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    storyPoints: integer("story_points"),
    estimateMinutes: integer("estimate_minutes"),
    remainingEstimateMinutes: integer("remaining_estimate_minutes"),
    isBlocked: boolean("is_blocked").default(false).notNull(),
    blockerReason: text("blocker_reason"),
    rankOrder: text("rank_order").notNull(),
    startDate: date("start_date", { mode: "string" }),
    dueDate: date("due_date", { mode: "string" }),
    acceptanceCriteria: text("acceptance_criteria"),
    definitionOfDone: text("definition_of_done"),
    technicalNotes: text("technical_notes"),
    businessRequirements: text("business_requirements"),
    reproductionSteps: text("reproduction_steps"),
    expectedBehavior: text("expected_behavior"),
    actualBehavior: text("actual_behavior"),
    environment: text("environment"),
    resolution: text("resolution"),
    resolutionNotes: text("resolution_notes"),
    businessValue: integer("business_value"),
    risk: text("risk"),
    complexity: text("complexity"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("issues_issue_key_uidx").on(table.issueKey),
    index("issues_project_idx").on(table.projectId),
    index("issues_assignee_idx").on(table.assigneeId),
    index("issues_status_idx").on(table.statusId),
    index("issues_parent_idx").on(table.parentId),
    index("issues_sprint_idx").on(table.sprintId),
    check(
      "issues_parent_not_self",
      sql`${table.parentId} is null or ${table.parentId} <> ${table.id}`,
    ),
  ],
);

export const sprintIssueHistory = pgTable(
  "sprint_issue_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sprintId: uuid("sprint_id")
      .notNull()
      .references(() => sprints.id, { onDelete: "cascade" }),
    issueId: uuid("issue_id").references(() => issues.id, {
      onDelete: "set null",
    }),
    issueKey: text("issue_key").notNull(),
    title: text("title").notNull(),
    storyPoints: integer("story_points"),
    statusCategory: text("status_category").notNull(),
    wasCompleted: boolean("was_completed").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("sprint_issue_history_sprint_idx").on(table.sprintId),
    uniqueIndex("sprint_issue_history_sprint_issue_uidx").on(
      table.sprintId,
      table.issueKey,
    ),
  ],
);

export const sprintCommitmentSnapshots = pgTable(
  "sprint_commitment_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sprintId: uuid("sprint_id")
      .notNull()
      .references(() => sprints.id, { onDelete: "cascade" }),
    issueId: uuid("issue_id").references(() => issues.id, {
      onDelete: "set null",
    }),
    issueKey: text("issue_key").notNull(),
    title: text("title").notNull(),
    storyPoints: integer("story_points"),
    statusCategory: text("status_category").notNull(),
    assigneeId: uuid("assignee_id").references(() => user.id, {
      onDelete: "set null",
    }),
    parentId: uuid("parent_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("sprint_commitment_snapshots_sprint_idx").on(table.sprintId),
    uniqueIndex("sprint_commitment_snapshots_sprint_issue_uidx").on(
      table.sprintId,
      table.issueKey,
    ),
  ],
);

export const sprintScopeChanges = pgTable(
  "sprint_scope_changes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sprintId: uuid("sprint_id")
      .notNull()
      .references(() => sprints.id, { onDelete: "cascade" }),
    issueId: uuid("issue_id").references(() => issues.id, {
      onDelete: "set null",
    }),
    issueKey: text("issue_key").notNull(),
    changeType: text("change_type").notNull(),
    reason: text("reason"),
    actorId: uuid("actor_id").references(() => user.id, {
      onDelete: "set null",
    }),
    beforePoints: integer("before_points"),
    afterPoints: integer("after_points"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("sprint_scope_changes_sprint_idx").on(table.sprintId),
    index("sprint_scope_changes_issue_idx").on(table.issueId),
  ],
);

export const sprintDailySnapshots = pgTable(
  "sprint_daily_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sprintId: uuid("sprint_id")
      .notNull()
      .references(() => sprints.id, { onDelete: "cascade" }),
    snapshotDate: date("snapshot_date", { mode: "string" }).notNull(),
    remainingPoints: integer("remaining_points").notNull(),
    completedPoints: integer("completed_points").notNull(),
    scopePoints: integer("scope_points").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("sprint_daily_snapshots_sprint_date_uidx").on(
      table.sprintId,
      table.snapshotDate,
    ),
  ],
);

export const boardWipLimits = pgTable(
  "board_wip_limits",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    statusId: uuid("status_id")
      .notNull()
      .references(() => workflowStatuses.id, { onDelete: "cascade" }),
    wipLimit: integer("wip_limit").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.projectId, table.statusId] }),
    check("board_wip_limits_positive", sql`${table.wipLimit} >= 0`),
  ],
);

export const issueComments = pgTable(
  "issue_comments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    issueId: uuid("issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    parentId: uuid("parent_id").references((): AnyPgColumn => issueComments.id, {
      onDelete: "cascade",
    }),
    body: text("body").notNull(),
    editedAt: timestamp("edited_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("issue_comments_issue_idx").on(table.issueId),
    index("issue_comments_parent_idx").on(table.parentId),
  ],
);

export const activityLogs = pgTable(
  "activity_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    issueId: uuid("issue_id").references(() => issues.id, {
      onDelete: "cascade",
    }),
    actorId: uuid("actor_id").references(() => user.id, {
      onDelete: "set null",
    }),
    entityType: text("entity_type").notNull(),
    entityId: uuid("entity_id").notNull(),
    action: text("action").notNull(),
    meta: jsonb("meta"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("activity_logs_issue_idx").on(table.issueId),
    index("activity_logs_entity_idx").on(table.entityType, table.entityId),
  ],
);

export const projectsRelations = relations(projects, ({ one, many }) => ({
  lead: one(user, { fields: [projects.leadId], references: [user.id] }),
  members: many(projectMembers),
  statuses: many(workflowStatuses),
  issues: many(issues),
}));

export const projectMembersRelations = relations(projectMembers, ({ one }) => ({
  project: one(projects, {
    fields: [projectMembers.projectId],
    references: [projects.id],
  }),
  user: one(user, { fields: [projectMembers.userId], references: [user.id] }),
}));

export const issuesRelations = relations(issues, ({ one, many }) => ({
  project: one(projects, {
    fields: [issues.projectId],
    references: [projects.id],
  }),
  status: one(workflowStatuses, {
    fields: [issues.statusId],
    references: [workflowStatuses.id],
  }),
  parent: one(issues, {
    fields: [issues.parentId],
    references: [issues.id],
    relationName: "issue_parent",
  }),
  children: many(issues, { relationName: "issue_parent" }),
  comments: many(issueComments),
}));
