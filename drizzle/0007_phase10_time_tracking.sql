CREATE TABLE "time_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" uuid NOT NULL,
	"issue_id" uuid NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"duration_minutes" integer,
	"description" text,
	"source" text NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "time_entries_employee_idx" ON "time_entries" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "time_entries_issue_idx" ON "time_entries" USING btree ("issue_id");--> statement-breakpoint
CREATE INDEX "time_entries_started_idx" ON "time_entries" USING btree ("started_at");--> statement-breakpoint
CREATE INDEX "time_entries_status_idx" ON "time_entries" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "time_entries_one_running_per_employee_uidx" ON "time_entries" USING btree ("employee_id") WHERE "time_entries"."status" = 'RUNNING';--> statement-breakpoint
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_duration_positive_chk" CHECK ("duration_minutes" IS NULL OR "duration_minutes" > 0);--> statement-breakpoint
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_running_open_chk" CHECK (("status" <> 'RUNNING') OR ("ended_at" IS NULL AND "duration_minutes" IS NULL));