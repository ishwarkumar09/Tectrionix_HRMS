CREATE TABLE "attendance_correction_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" uuid NOT NULL,
	"attendance_record_id" uuid,
	"work_date" date NOT NULL,
	"requested_check_in_at" timestamp with time zone,
	"requested_check_out_at" timestamp with time zone,
	"reason" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"reviewer_id" uuid,
	"reviewed_at" timestamp with time zone,
	"review_comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attendance_policies" ALTER COLUMN "break_policy" SET DEFAULT '{"requireEndBreakBeforeCheckout":true,"unpaidBreakTypes":["LUNCH","SHORT","OTHER"],"maxBreakMinutes":null}'::jsonb;--> statement-breakpoint
ALTER TABLE "attendance_policies" ADD COLUMN "half_day_threshold_minutes" integer;--> statement-breakpoint
ALTER TABLE "attendance_policies" ADD COLUMN "week_off_days" jsonb DEFAULT '[0,6]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "attendance_correction_requests" ADD CONSTRAINT "attendance_correction_requests_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_correction_requests" ADD CONSTRAINT "attendance_correction_requests_attendance_record_id_attendance_records_id_fk" FOREIGN KEY ("attendance_record_id") REFERENCES "public"."attendance_records"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_correction_requests" ADD CONSTRAINT "attendance_correction_requests_reviewer_id_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attendance_correction_requests_employee_idx" ON "attendance_correction_requests" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "attendance_correction_requests_status_idx" ON "attendance_correction_requests" USING btree ("status");--> statement-breakpoint
CREATE INDEX "attendance_correction_requests_work_date_idx" ON "attendance_correction_requests" USING btree ("work_date");