CREATE TABLE "sprint_issue_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sprint_id" uuid NOT NULL,
	"issue_id" uuid,
	"issue_key" text NOT NULL,
	"title" text NOT NULL,
	"story_points" integer,
	"status_category" text NOT NULL,
	"was_completed" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sprints" ADD COLUMN "committed_points" integer;--> statement-breakpoint
ALTER TABLE "sprints" ADD COLUMN "completed_points" integer;--> statement-breakpoint
ALTER TABLE "sprints" ADD COLUMN "completed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sprint_issue_history" ADD CONSTRAINT "sprint_issue_history_sprint_id_sprints_id_fk" FOREIGN KEY ("sprint_id") REFERENCES "public"."sprints"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sprint_issue_history" ADD CONSTRAINT "sprint_issue_history_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sprint_issue_history_sprint_idx" ON "sprint_issue_history" USING btree ("sprint_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sprint_issue_history_sprint_issue_uidx" ON "sprint_issue_history" USING btree ("sprint_id","issue_key");--> statement-breakpoint
CREATE INDEX "issues_sprint_idx" ON "issues" USING btree ("sprint_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sprints_one_active_per_project_uidx" ON "sprints" USING btree ("project_id") WHERE "sprints"."status" = 'ACTIVE';