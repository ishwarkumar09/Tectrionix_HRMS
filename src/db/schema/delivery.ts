import {
  boolean,
  check,
  date,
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
import { issues, projects, sprints } from "./projects";

export const projectReleases = pgTable(
  "project_releases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    version: text("version").notNull(),
    description: text("description"),
    ownerId: uuid("owner_id").references(() => user.id, { onDelete: "set null" }),
    startDate: date("start_date", { mode: "string" }),
    releaseDate: date("release_date", { mode: "string" }),
    status: text("status").default("UNRELEASED").notNull(),
    notes: text("notes"),
    deploymentStatus: text("deployment_status").default("NOT_STARTED").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("project_releases_project_version_uidx").on(table.projectId, table.version),
    index("project_releases_project_idx").on(table.projectId, table.status),
  ],
);

export const releaseIssues = pgTable(
  "release_issues",
  {
    releaseId: uuid("release_id")
      .notNull()
      .references(() => projectReleases.id, { onDelete: "cascade" }),
    issueId: uuid("issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.releaseId, table.issueId] })],
);

export const projectMilestones = pgTable(
  "project_milestones",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    sprintId: uuid("sprint_id").references(() => sprints.id, { onDelete: "set null" }),
    releaseId: uuid("release_id").references(() => projectReleases.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    description: text("description"),
    ownerId: uuid("owner_id").references(() => user.id, { onDelete: "set null" }),
    dueDate: date("due_date", { mode: "string" }),
    completionCriteria: text("completion_criteria"),
    status: text("status").default("PLANNED").notNull(),
    risk: text("risk").default("MEDIUM").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("project_milestones_project_idx").on(table.projectId, table.dueDate)],
);

export const milestoneIssues = pgTable(
  "milestone_issues",
  {
    milestoneId: uuid("milestone_id")
      .notNull()
      .references(() => projectMilestones.id, { onDelete: "cascade" }),
    issueId: uuid("issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.milestoneId, table.issueId] })],
);

export const projectRisks = pgTable(
  "project_risks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    category: text("category").default("DELIVERY").notNull(),
    probability: integer("probability").default(3).notNull(),
    impact: integer("impact").default(3).notNull(),
    ownerId: uuid("owner_id").references(() => user.id, { onDelete: "set null" }),
    mitigationPlan: text("mitigation_plan"),
    dueDate: date("due_date", { mode: "string" }),
    status: text("status").default("OPEN").notNull(),
    linkedIssueId: uuid("linked_issue_id").references(() => issues.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("project_risks_project_idx").on(table.projectId, table.status),
    check("project_risks_probability_range", sql`${table.probability} between 1 and 5`),
    check("project_risks_impact_range", sql`${table.impact} between 1 and 5`),
  ],
);

export const projectDecisions = pgTable(
  "project_decisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    context: text("context"),
    optionsConsidered: text("options_considered"),
    selectedDecision: text("selected_decision"),
    ownerId: uuid("owner_id").references(() => user.id, { onDelete: "set null" }),
    decisionDate: date("decision_date", { mode: "string" }),
    relatedIssueId: uuid("related_issue_id").references(() => issues.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("project_decisions_project_idx").on(table.projectId)],
);

export const testSuites = pgTable(
  "test_suites",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("test_suites_project_idx").on(table.projectId)],
);

export const testCases = pgTable(
  "test_cases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    suiteId: uuid("suite_id").references(() => testSuites.id, { onDelete: "set null" }),
    caseKey: text("case_key").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    preconditions: text("preconditions"),
    steps: text("steps"),
    expectedResults: text("expected_results"),
    priority: text("priority").default("MEDIUM").notNull(),
    ownerId: uuid("owner_id").references(() => user.id, { onDelete: "set null" }),
    linkedIssueId: uuid("linked_issue_id").references(() => issues.id, { onDelete: "set null" }),
    environment: text("environment"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("test_cases_project_key_uidx").on(table.projectId, table.caseKey),
    index("test_cases_project_idx").on(table.projectId),
  ],
);

export const testRuns = pgTable(
  "test_runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    releaseId: uuid("release_id").references(() => projectReleases.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    status: text("status").default("OPEN").notNull(),
    createdBy: uuid("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("test_runs_project_idx").on(table.projectId)],
);

export const testExecutions = pgTable(
  "test_executions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    runId: uuid("run_id")
      .notNull()
      .references(() => testRuns.id, { onDelete: "cascade" }),
    caseId: uuid("case_id")
      .notNull()
      .references(() => testCases.id, { onDelete: "cascade" }),
    status: text("status").default("NOT_EXECUTED").notNull(),
    actualResults: text("actual_results"),
    executedBy: uuid("executed_by").references(() => user.id, { onDelete: "set null" }),
    executedAt: timestamp("executed_at", { withTimezone: true }),
    bugIssueId: uuid("bug_issue_id").references(() => issues.id, { onDelete: "set null" }),
  },
  (table) => [uniqueIndex("test_executions_run_case_uidx").on(table.runId, table.caseId)],
);

export const projectInitiatives = pgTable(
  "project_initiatives",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    ownerId: uuid("owner_id").references(() => user.id, { onDelete: "set null" }),
    businessValue: integer("business_value"),
    startDate: date("start_date", { mode: "string" }),
    targetDate: date("target_date", { mode: "string" }),
    status: text("status").default("PLANNED").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("project_initiatives_status_idx").on(table.status)],
);

export const initiativeProjects = pgTable(
  "initiative_projects",
  {
    initiativeId: uuid("initiative_id")
      .notNull()
      .references(() => projectInitiatives.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.initiativeId, table.projectId] })],
);

export const initiativeEpics = pgTable(
  "initiative_epics",
  {
    initiativeId: uuid("initiative_id")
      .notNull()
      .references(() => projectInitiatives.id, { onDelete: "cascade" }),
    issueId: uuid("issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.initiativeId, table.issueId] })],
);

export const releaseChecklistItems = pgTable(
  "release_checklist_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    releaseId: uuid("release_id")
      .notNull()
      .references(() => projectReleases.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    done: boolean("done").default(false).notNull(),
  },
  (table) => [index("release_checklist_release_idx").on(table.releaseId)],
);
