CREATE TABLE "attendance_breaks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attendance_session_id" uuid NOT NULL,
	"break_type" text DEFAULT 'SHORT' NOT NULL,
	"start_at" timestamp with time zone NOT NULL,
	"end_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attendance_policies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"timezone" text DEFAULT 'Asia/Kolkata' NOT NULL,
	"work_start_time" time NOT NULL,
	"work_end_time" time NOT NULL,
	"grace_period_minutes" integer DEFAULT 0 NOT NULL,
	"required_work_minutes" integer NOT NULL,
	"break_policy" jsonb DEFAULT '{"requireEndBreakBeforeCheckout":true}'::jsonb NOT NULL,
	"allow_remote_attendance" boolean DEFAULT true NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attendance_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" uuid NOT NULL,
	"work_date" date NOT NULL,
	"policy_id" uuid NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"first_check_in_at" timestamp with time zone,
	"last_check_out_at" timestamp with time zone,
	"total_worked_minutes" integer DEFAULT 0 NOT NULL,
	"total_break_minutes" integer DEFAULT 0 NOT NULL,
	"late_by_minutes" integer DEFAULT 0 NOT NULL,
	"early_leave_by_minutes" integer DEFAULT 0 NOT NULL,
	"source" text DEFAULT 'WEB' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attendance_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attendance_record_id" uuid NOT NULL,
	"employee_id" uuid NOT NULL,
	"check_in_at" timestamp with time zone NOT NULL,
	"check_out_at" timestamp with time zone,
	"check_in_source" text DEFAULT 'WEB' NOT NULL,
	"check_out_source" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employee_attendance_policies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" uuid NOT NULL,
	"policy_id" uuid NOT NULL,
	"effective_from" date NOT NULL,
	"effective_to" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attendance_breaks" ADD CONSTRAINT "attendance_breaks_attendance_session_id_attendance_sessions_id_fk" FOREIGN KEY ("attendance_session_id") REFERENCES "public"."attendance_sessions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_policy_id_attendance_policies_id_fk" FOREIGN KEY ("policy_id") REFERENCES "public"."attendance_policies"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_attendance_record_id_attendance_records_id_fk" FOREIGN KEY ("attendance_record_id") REFERENCES "public"."attendance_records"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_attendance_policies" ADD CONSTRAINT "employee_attendance_policies_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_attendance_policies" ADD CONSTRAINT "employee_attendance_policies_policy_id_attendance_policies_id_fk" FOREIGN KEY ("policy_id") REFERENCES "public"."attendance_policies"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attendance_breaks_session_idx" ON "attendance_breaks" USING btree ("attendance_session_id");--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_breaks_one_open_per_session_uidx" ON "attendance_breaks" USING btree ("attendance_session_id") WHERE "attendance_breaks"."end_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_records_employee_work_date_uidx" ON "attendance_records" USING btree ("employee_id","work_date");--> statement-breakpoint
CREATE INDEX "attendance_records_work_date_idx" ON "attendance_records" USING btree ("work_date");--> statement-breakpoint
CREATE INDEX "attendance_records_status_idx" ON "attendance_records" USING btree ("status");--> statement-breakpoint
CREATE INDEX "attendance_sessions_record_idx" ON "attendance_sessions" USING btree ("attendance_record_id");--> statement-breakpoint
CREATE INDEX "attendance_sessions_employee_idx" ON "attendance_sessions" USING btree ("employee_id");--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_sessions_one_open_per_employee_uidx" ON "attendance_sessions" USING btree ("employee_id") WHERE "attendance_sessions"."check_out_at" is null;--> statement-breakpoint
CREATE INDEX "employee_attendance_policies_employee_idx" ON "employee_attendance_policies" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "employee_attendance_policies_policy_idx" ON "employee_attendance_policies" USING btree ("policy_id");