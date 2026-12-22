CREATE TABLE "initiative_epics" (
	"initiative_id" uuid NOT NULL,
	"issue_id" uuid NOT NULL,
	CONSTRAINT "initiative_epics_initiative_id_issue_id_pk" PRIMARY KEY("initiative_id","issue_id")
);
--> statement-breakpoint
CREATE TABLE "initiative_projects" (
	"initiative_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	CONSTRAINT "initiative_projects_initiative_id_project_id_pk" PRIMARY KEY("initiative_id","project_id")
);
--> statement-breakpoint
CREATE TABLE "project_initiatives" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"owner_id" uuid,
	"business_value" integer,
	"start_date" date,
	"target_date" date,
	"status" text DEFAULT 'PLANNED' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "initiative_epics" ADD CONSTRAINT "initiative_epics_initiative_id_project_initiatives_id_fk" FOREIGN KEY ("initiative_id") REFERENCES "public"."project_initiatives"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "initiative_epics" ADD CONSTRAINT "initiative_epics_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "initiative_projects" ADD CONSTRAINT "initiative_projects_initiative_id_project_initiatives_id_fk" FOREIGN KEY ("initiative_id") REFERENCES "public"."project_initiatives"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "initiative_projects" ADD CONSTRAINT "initiative_projects_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_initiatives" ADD CONSTRAINT "project_initiatives_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "project_initiatives_status_idx" ON "project_initiatives" USING btree ("status");--> statement-breakpoint
ALTER TABLE "issue_links" ADD CONSTRAINT "issue_links_dependency_kind_check" CHECK ("issue_links"."dependency_kind" in ('FINISH_TO_START', 'START_TO_START', 'FINISH_TO_FINISH', 'START_TO_FINISH'));--> statement-breakpoint
ALTER TABLE "project_risks" ADD CONSTRAINT "project_risks_probability_range" CHECK ("project_risks"."probability" between 1 and 5);--> statement-breakpoint
ALTER TABLE "project_risks" ADD CONSTRAINT "project_risks_impact_range" CHECK ("project_risks"."impact" between 1 and 5);