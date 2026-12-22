CREATE TABLE "issue_collaborators" (
	"issue_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "issue_collaborators_issue_id_user_id_pk" PRIMARY KEY("issue_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "issue_components" (
	"issue_id" uuid NOT NULL,
	"component_id" uuid NOT NULL,
	CONSTRAINT "issue_components_issue_id_component_id_pk" PRIMARY KEY("issue_id","component_id")
);
--> statement-breakpoint
CREATE TABLE "issue_labels" (
	"issue_id" uuid NOT NULL,
	"label_id" uuid NOT NULL,
	CONSTRAINT "issue_labels_issue_id_label_id_pk" PRIMARY KEY("issue_id","label_id")
);
--> statement-breakpoint
CREATE TABLE "issue_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"source_issue_id" uuid NOT NULL,
	"target_issue_id" uuid NOT NULL,
	"link_type" text NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "issue_links_not_self" CHECK ("issue_links"."source_issue_id" <> "issue_links"."target_issue_id")
);
--> statement-breakpoint
CREATE TABLE "issue_watchers" (
	"issue_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "issue_watchers_issue_id_user_id_pk" PRIMARY KEY("issue_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "project_components" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"owner_id" uuid,
	"default_assignee_id" uuid,
	"lead_id" uuid,
	"status" text DEFAULT 'ACTIVE' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_favorites" (
	"project_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "project_favorites_project_id_user_id_pk" PRIMARY KEY("project_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "project_labels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_member_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text NOT NULL,
	"action" text NOT NULL,
	"actor_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_recent_views" (
	"project_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"viewed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "project_recent_views_project_id_user_id_pk" PRIMARY KEY("project_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "project_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"project_type" text DEFAULT 'SOFTWARE' NOT NULL,
	"methodology" text DEFAULT 'SCRUM' NOT NULL,
	"default_sprint_days" integer DEFAULT 14 NOT NULL,
	"estimation_method" text DEFAULT 'STORY_POINTS' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "work_item_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"category" text DEFAULT 'STANDARD' NOT NULL,
	"icon" text,
	"default_priority" text DEFAULT 'MEDIUM' NOT NULL,
	"estimation_method" text DEFAULT 'STORY_POINTS' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workflow_transitions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"from_status_id" uuid NOT NULL,
	"to_status_id" uuid NOT NULL,
	"name" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "remaining_estimate_minutes" integer;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "start_date" date;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "acceptance_criteria" text;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "definition_of_done" text;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "technical_notes" text;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "business_requirements" text;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "reproduction_steps" text;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "expected_behavior" text;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "actual_behavior" text;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "environment" text;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "resolution" text;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "resolution_notes" text;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "business_value" integer;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "risk" text;--> statement-breakpoint
ALTER TABLE "issues" ADD COLUMN "complexity" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "status" text DEFAULT 'ACTIVE' NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "project_type" text DEFAULT 'SOFTWARE' NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "category" text;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "visibility" text DEFAULT 'MEMBERS' NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "methodology" text DEFAULT 'SCRUM' NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "priority" text DEFAULT 'MEDIUM' NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "start_date" date;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "target_end_date" date;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "deadline" date;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "owner_id" uuid;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "manager_id" uuid;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "product_owner_id" uuid;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "scrum_master_id" uuid;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "department_id" uuid;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "business_unit_id" uuid;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "budget" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "currency" text DEFAULT 'INR' NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "planned_effort_minutes" integer;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "default_sprint_days" integer DEFAULT 14 NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "estimation_method" text DEFAULT 'STORY_POINTS' NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "template_id" uuid;--> statement-breakpoint
ALTER TABLE "issue_collaborators" ADD CONSTRAINT "issue_collaborators_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_collaborators" ADD CONSTRAINT "issue_collaborators_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_components" ADD CONSTRAINT "issue_components_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_components" ADD CONSTRAINT "issue_components_component_id_project_components_id_fk" FOREIGN KEY ("component_id") REFERENCES "public"."project_components"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_labels" ADD CONSTRAINT "issue_labels_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_labels" ADD CONSTRAINT "issue_labels_label_id_project_labels_id_fk" FOREIGN KEY ("label_id") REFERENCES "public"."project_labels"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_links" ADD CONSTRAINT "issue_links_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_links" ADD CONSTRAINT "issue_links_source_issue_id_issues_id_fk" FOREIGN KEY ("source_issue_id") REFERENCES "public"."issues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_links" ADD CONSTRAINT "issue_links_target_issue_id_issues_id_fk" FOREIGN KEY ("target_issue_id") REFERENCES "public"."issues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_links" ADD CONSTRAINT "issue_links_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_watchers" ADD CONSTRAINT "issue_watchers_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issue_watchers" ADD CONSTRAINT "issue_watchers_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_components" ADD CONSTRAINT "project_components_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_components" ADD CONSTRAINT "project_components_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_components" ADD CONSTRAINT "project_components_default_assignee_id_user_id_fk" FOREIGN KEY ("default_assignee_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_components" ADD CONSTRAINT "project_components_lead_id_user_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_favorites" ADD CONSTRAINT "project_favorites_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_favorites" ADD CONSTRAINT "project_favorites_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_labels" ADD CONSTRAINT "project_labels_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_member_history" ADD CONSTRAINT "project_member_history_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_member_history" ADD CONSTRAINT "project_member_history_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_member_history" ADD CONSTRAINT "project_member_history_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_recent_views" ADD CONSTRAINT "project_recent_views_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_recent_views" ADD CONSTRAINT "project_recent_views_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_transitions" ADD CONSTRAINT "workflow_transitions_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_transitions" ADD CONSTRAINT "workflow_transitions_from_status_id_workflow_statuses_id_fk" FOREIGN KEY ("from_status_id") REFERENCES "public"."workflow_statuses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_transitions" ADD CONSTRAINT "workflow_transitions_to_status_id_workflow_statuses_id_fk" FOREIGN KEY ("to_status_id") REFERENCES "public"."workflow_statuses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "issue_collaborators_user_idx" ON "issue_collaborators" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "issue_components_component_idx" ON "issue_components" USING btree ("component_id");--> statement-breakpoint
CREATE INDEX "issue_labels_label_idx" ON "issue_labels" USING btree ("label_id");--> statement-breakpoint
CREATE UNIQUE INDEX "issue_links_unique_uidx" ON "issue_links" USING btree ("source_issue_id","target_issue_id","link_type");--> statement-breakpoint
CREATE INDEX "issue_links_source_idx" ON "issue_links" USING btree ("source_issue_id");--> statement-breakpoint
CREATE INDEX "issue_links_target_idx" ON "issue_links" USING btree ("target_issue_id");--> statement-breakpoint
CREATE INDEX "issue_watchers_user_idx" ON "issue_watchers" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "project_components_project_name_uidx" ON "project_components" USING btree ("project_id","name");--> statement-breakpoint
CREATE INDEX "project_components_project_idx" ON "project_components" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "project_favorites_user_idx" ON "project_favorites" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "project_labels_project_name_uidx" ON "project_labels" USING btree ("project_id","name");--> statement-breakpoint
CREATE INDEX "project_labels_project_idx" ON "project_labels" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "project_member_history_project_idx" ON "project_member_history" USING btree ("project_id","created_at");--> statement-breakpoint
CREATE INDEX "project_recent_views_user_idx" ON "project_recent_views" USING btree ("user_id","viewed_at");--> statement-breakpoint
CREATE UNIQUE INDEX "project_templates_key_uidx" ON "project_templates" USING btree ("key");--> statement-breakpoint
CREATE UNIQUE INDEX "work_item_types_key_uidx" ON "work_item_types" USING btree ("key");--> statement-breakpoint
CREATE UNIQUE INDEX "workflow_transitions_unique_uidx" ON "workflow_transitions" USING btree ("project_id","from_status_id","to_status_id");--> statement-breakpoint
CREATE INDEX "workflow_transitions_project_idx" ON "workflow_transitions" USING btree ("project_id");--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_manager_id_user_id_fk" FOREIGN KEY ("manager_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_product_owner_id_user_id_fk" FOREIGN KEY ("product_owner_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_scrum_master_id_user_id_fk" FOREIGN KEY ("scrum_master_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_business_unit_id_business_units_id_fk" FOREIGN KEY ("business_unit_id") REFERENCES "public"."business_units"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "projects_status_idx" ON "projects" USING btree ("status");--> statement-breakpoint
CREATE INDEX "projects_lead_idx" ON "projects" USING btree ("lead_id");--> statement-breakpoint
CREATE INDEX "projects_department_idx" ON "projects" USING btree ("department_id");--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_template_id_project_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."project_templates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
UPDATE "projects" SET "status" = 'ARCHIVED' WHERE "archived_at" IS NOT NULL;--> statement-breakpoint
INSERT INTO "work_item_types" ("key", "name", "category", "default_priority")
VALUES
	('EPIC', 'Epic', 'EPIC', 'MEDIUM'),
	('STORY', 'Story', 'STANDARD', 'MEDIUM'),
	('TASK', 'Task', 'STANDARD', 'MEDIUM'),
	('SUBTASK', 'Subtask', 'SUBTASK', 'MEDIUM'),
	('BUG', 'Bug', 'STANDARD', 'HIGH'),
	('IMPROVEMENT', 'Improvement', 'STANDARD', 'MEDIUM'),
	('FEATURE', 'Feature', 'STANDARD', 'MEDIUM'),
	('TECHNICAL_TASK', 'Technical Task', 'STANDARD', 'MEDIUM'),
	('RESEARCH_TASK', 'Research Task', 'STANDARD', 'MEDIUM'),
	('SPIKE', 'Spike', 'STANDARD', 'MEDIUM'),
	('CHANGE_REQUEST', 'Change Request', 'STANDARD', 'HIGH'),
	('SUPPORT_REQUEST', 'Support Request', 'STANDARD', 'MEDIUM'),
	('QA_TASK', 'QA Task', 'STANDARD', 'MEDIUM'),
	('TEST_CASE', 'Test Case', 'STANDARD', 'MEDIUM'),
	('TEST_EXECUTION', 'Test Execution', 'STANDARD', 'MEDIUM'),
	('MILESTONE', 'Milestone', 'STANDARD', 'HIGH')
ON CONFLICT ("key") DO NOTHING;--> statement-breakpoint
INSERT INTO "project_templates" ("key", "name", "description", "project_type", "methodology", "default_sprint_days", "estimation_method")
VALUES
	('SCRUM_SOFTWARE', 'Scrum software delivery', 'Software project with Scrum defaults, two-week sprints, and story points.', 'SOFTWARE', 'SCRUM', 14, 'STORY_POINTS'),
	('KANBAN_OPERATIONS', 'Kanban operations', 'Operations project with continuous flow and hour estimates.', 'BUSINESS_OPERATIONS', 'KANBAN', 14, 'HOURS'),
	('MARKETING_CAMPAIGN', 'Marketing campaign', 'Campaign project with hybrid planning and a target end date.', 'MARKETING', 'HYBRID', 7, 'ISSUE_COUNT')
ON CONFLICT ("key") DO NOTHING;--> statement-breakpoint
INSERT INTO "workflow_transitions" ("project_id", "from_status_id", "to_status_id", "name")
SELECT src."project_id", src."id", dest."id", dest."name"
FROM "workflow_statuses" AS src
INNER JOIN "workflow_statuses" AS dest
	ON dest."project_id" = src."project_id"
	AND dest."id" <> src."id"
ON CONFLICT DO NOTHING;