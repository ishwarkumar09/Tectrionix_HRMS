CREATE TABLE "board_wip_limits" (
	"project_id" uuid NOT NULL,
	"status_id" uuid NOT NULL,
	"wip_limit" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "board_wip_limits_project_id_status_id_pk" PRIMARY KEY("project_id","status_id"),
	CONSTRAINT "board_wip_limits_positive" CHECK ("board_wip_limits"."wip_limit" >= 0)
);
--> statement-breakpoint
CREATE TABLE "sprint_commitment_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sprint_id" uuid NOT NULL,
	"issue_id" uuid,
	"issue_key" text NOT NULL,
	"title" text NOT NULL,
	"story_points" integer,
	"status_category" text NOT NULL,
	"assignee_id" uuid,
	"parent_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sprint_daily_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sprint_id" uuid NOT NULL,
	"snapshot_date" date NOT NULL,
	"remaining_points" integer NOT NULL,
	"completed_points" integer NOT NULL,
	"scope_points" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sprint_scope_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sprint_id" uuid NOT NULL,
	"issue_id" uuid,
	"issue_key" text NOT NULL,
	"change_type" text NOT NULL,
	"reason" text,
	"actor_id" uuid,
	"before_points" integer,
	"after_points" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "capacity_aggregation" text DEFAULT 'ALL_ISSUES' NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "daily_hours" integer DEFAULT 8 NOT NULL;--> statement-breakpoint
ALTER TABLE "sprints" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "sprints" ADD COLUMN "owner_id" uuid;--> statement-breakpoint
ALTER TABLE "sprints" ADD COLUMN "duration_days" integer;--> statement-breakpoint
ALTER TABLE "sprints" ADD COLUMN "estimation_method" text DEFAULT 'STORY_POINTS' NOT NULL;--> statement-breakpoint
ALTER TABLE "sprints" ADD COLUMN "planning_notes" text;--> statement-breakpoint
ALTER TABLE "sprints" ADD COLUMN "started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sprints" ADD COLUMN "cancelled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "board_wip_limits" ADD CONSTRAINT "board_wip_limits_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "board_wip_limits" ADD CONSTRAINT "board_wip_limits_status_id_workflow_statuses_id_fk" FOREIGN KEY ("status_id") REFERENCES "public"."workflow_statuses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sprint_commitment_snapshots" ADD CONSTRAINT "sprint_commitment_snapshots_sprint_id_sprints_id_fk" FOREIGN KEY ("sprint_id") REFERENCES "public"."sprints"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sprint_commitment_snapshots" ADD CONSTRAINT "sprint_commitment_snapshots_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sprint_commitment_snapshots" ADD CONSTRAINT "sprint_commitment_snapshots_assignee_id_user_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sprint_daily_snapshots" ADD CONSTRAINT "sprint_daily_snapshots_sprint_id_sprints_id_fk" FOREIGN KEY ("sprint_id") REFERENCES "public"."sprints"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sprint_scope_changes" ADD CONSTRAINT "sprint_scope_changes_sprint_id_sprints_id_fk" FOREIGN KEY ("sprint_id") REFERENCES "public"."sprints"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sprint_scope_changes" ADD CONSTRAINT "sprint_scope_changes_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sprint_scope_changes" ADD CONSTRAINT "sprint_scope_changes_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sprint_commitment_snapshots_sprint_idx" ON "sprint_commitment_snapshots" USING btree ("sprint_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sprint_commitment_snapshots_sprint_issue_uidx" ON "sprint_commitment_snapshots" USING btree ("sprint_id","issue_key");--> statement-breakpoint
CREATE UNIQUE INDEX "sprint_daily_snapshots_sprint_date_uidx" ON "sprint_daily_snapshots" USING btree ("sprint_id","snapshot_date");--> statement-breakpoint
CREATE INDEX "sprint_scope_changes_sprint_idx" ON "sprint_scope_changes" USING btree ("sprint_id");--> statement-breakpoint
CREATE INDEX "sprint_scope_changes_issue_idx" ON "sprint_scope_changes" USING btree ("issue_id");--> statement-breakpoint
ALTER TABLE "sprints" ADD CONSTRAINT "sprints_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;