import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { user } from "./auth";
import { issues, projects, workflowStatuses } from "./projects";

export const projectTemplates = pgTable(
  "project_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    key: text("key").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    projectType: text("project_type").default("SOFTWARE").notNull(),
    methodology: text("methodology").default("SCRUM").notNull(),
    defaultSprintDays: integer("default_sprint_days").default(14).notNull(),
    estimationMethod: text("estimation_method").default("STORY_POINTS").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex("project_templates_key_uidx").on(table.key)],
);

export const projectFavorites = pgTable(
  "project_favorites",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.projectId, table.userId] }),
    index("project_favorites_user_idx").on(table.userId),
  ],
);

export const projectRecentViews = pgTable(
  "project_recent_views",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    viewedAt: timestamp("viewed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.projectId, table.userId] }),
    index("project_recent_views_user_idx").on(table.userId, table.viewedAt),
  ],
);

export const projectMemberHistory = pgTable(
  "project_member_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    action: text("action").notNull(),
    actorId: uuid("actor_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("project_member_history_project_idx").on(table.projectId, table.createdAt),
  ],
);

export const workItemTypes = pgTable(
  "work_item_types",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    key: text("key").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    category: text("category").default("STANDARD").notNull(),
    icon: text("icon"),
    defaultPriority: text("default_priority").default("MEDIUM").notNull(),
    estimationMethod: text("estimation_method").default("STORY_POINTS").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex("work_item_types_key_uidx").on(table.key)],
);

export const projectLabels = pgTable(
  "project_labels",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("project_labels_project_name_uidx").on(table.projectId, table.name),
    index("project_labels_project_idx").on(table.projectId),
  ],
);

export const issueLabels = pgTable(
  "issue_labels",
  {
    issueId: uuid("issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
    labelId: uuid("label_id")
      .notNull()
      .references(() => projectLabels.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.issueId, table.labelId] }),
    index("issue_labels_label_idx").on(table.labelId),
  ],
);

export const projectComponents = pgTable(
  "project_components",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    ownerId: uuid("owner_id").references(() => user.id, { onDelete: "set null" }),
    defaultAssigneeId: uuid("default_assignee_id").references(() => user.id, {
      onDelete: "set null",
    }),
    leadId: uuid("lead_id").references(() => user.id, { onDelete: "set null" }),
    status: text("status").default("ACTIVE").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("project_components_project_name_uidx").on(table.projectId, table.name),
    index("project_components_project_idx").on(table.projectId),
  ],
);

export const issueComponents = pgTable(
  "issue_components",
  {
    issueId: uuid("issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
    componentId: uuid("component_id")
      .notNull()
      .references(() => projectComponents.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.issueId, table.componentId] }),
    index("issue_components_component_idx").on(table.componentId),
  ],
);

export const issueLinks = pgTable(
  "issue_links",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    sourceIssueId: uuid("source_issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
    targetIssueId: uuid("target_issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
    linkType: text("link_type").notNull(),
    createdBy: uuid("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("issue_links_unique_uidx").on(
      table.sourceIssueId,
      table.targetIssueId,
      table.linkType,
    ),
    index("issue_links_source_idx").on(table.sourceIssueId),
    index("issue_links_target_idx").on(table.targetIssueId),
    check(
      "issue_links_not_self",
      sql`${table.sourceIssueId} <> ${table.targetIssueId}`,
    ),
  ],
);

export const issueWatchers = pgTable(
  "issue_watchers",
  {
    issueId: uuid("issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.issueId, table.userId] }),
    index("issue_watchers_user_idx").on(table.userId),
  ],
);

export const issueCollaborators = pgTable(
  "issue_collaborators",
  {
    issueId: uuid("issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.issueId, table.userId] }),
    index("issue_collaborators_user_idx").on(table.userId),
  ],
);

export const workflowTransitions = pgTable(
  "workflow_transitions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    fromStatusId: uuid("from_status_id")
      .notNull()
      .references(() => workflowStatuses.id, { onDelete: "cascade" }),
    toStatusId: uuid("to_status_id")
      .notNull()
      .references(() => workflowStatuses.id, { onDelete: "cascade" }),
    name: text("name"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("workflow_transitions_unique_uidx").on(
      table.projectId,
      table.fromStatusId,
      table.toStatusId,
    ),
    index("workflow_transitions_project_idx").on(table.projectId),
  ],
);
