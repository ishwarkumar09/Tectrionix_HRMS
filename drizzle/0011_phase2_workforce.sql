CREATE TABLE "leave_blackout_dates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"leave_policy_id" uuid NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "overtime_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" uuid NOT NULL,
	"work_date" date NOT NULL,
	"minutes" integer NOT NULL,
	"reason" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"reviewer_id" uuid,
	"reviewed_at" timestamp with time zone,
	"review_comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shift_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shift_id" uuid NOT NULL,
	"employee_id" uuid,
	"department_id" uuid,
	"effective_from" date NOT NULL,
	"effective_to" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shift_roster_days" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" uuid NOT NULL,
	"work_date" date NOT NULL,
	"shift_id" uuid NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shift_swap_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"requester_employee_id" uuid NOT NULL,
	"target_employee_id" uuid NOT NULL,
	"requester_date" date NOT NULL,
	"target_date" date NOT NULL,
	"requester_shift_id" uuid,
	"target_shift_id" uuid,
	"reason" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"reviewer_id" uuid,
	"reviewed_at" timestamp with time zone,
	"review_comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shifts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"category" text DEFAULT 'GENERAL' NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"crosses_midnight" boolean DEFAULT false NOT NULL,
	"break_minutes" integer DEFAULT 0 NOT NULL,
	"week_off_days" jsonb DEFAULT '[0,6]'::jsonb NOT NULL,
	"overtime_eligible" boolean DEFAULT true NOT NULL,
	"min_staffing" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "timesheets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" uuid NOT NULL,
	"period_start" date NOT NULL,
	"period_end" date NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"submitted_at" timestamp with time zone,
	"reviewer_id" uuid,
	"reviewed_at" timestamp with time zone,
	"review_comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attendance_correction_requests" ADD COLUMN "approval_stage" text DEFAULT 'MANAGER' NOT NULL;--> statement-breakpoint
ALTER TABLE "attendance_correction_requests" ADD COLUMN "attachment_storage_key" text;--> statement-breakpoint
ALTER TABLE "attendance_correction_requests" ADD COLUMN "attachment_file_name" text;--> statement-breakpoint
ALTER TABLE "attendance_correction_requests" ADD COLUMN "attachment_mime_type" text;--> statement-breakpoint
ALTER TABLE "attendance_policies" ADD COLUMN "overtime_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "attendance_policies" ADD COLUMN "overtime_after_minutes" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "attendance_policies" ADD COLUMN "min_overtime_minutes" integer DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE "attendance_policies" ADD COLUMN "overtime_requires_approval" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "attendance_policies" ADD COLUMN "flexible_schedule" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "attendance_policies" ADD COLUMN "crosses_midnight" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "attendance_policies" ADD COLUMN "correction_approval_levels" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "attendance_policies" ADD COLUMN "require_correction_attachment" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "attendance_policies" ADD COLUMN "allowed_ip_cidrs" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD COLUMN "overtime_minutes" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD COLUMN "shift_id" uuid;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD COLUMN "work_mode" text DEFAULT 'OFFICE' NOT NULL;--> statement-breakpoint
ALTER TABLE "holidays" ADD COLUMN "office_id" uuid;--> statement-breakpoint
ALTER TABLE "leave_policies" ADD COLUMN "min_notice_days" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "leave_policies" ADD COLUMN "max_duration_days" numeric(8, 2);--> statement-breakpoint
ALTER TABLE "leave_policies" ADD COLUMN "sandwich_policy" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "leave_policies" ADD COLUMN "probation_restricted" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "leave_policies" ADD COLUMN "requires_attachment" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "leave_policies" ADD COLUMN "approval_levels" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "leave_requests" ADD COLUMN "approval_stage" text DEFAULT 'MANAGER' NOT NULL;--> statement-breakpoint
ALTER TABLE "leave_requests" ADD COLUMN "attachment_storage_key" text;--> statement-breakpoint
ALTER TABLE "leave_requests" ADD COLUMN "attachment_file_name" text;--> statement-breakpoint
ALTER TABLE "leave_requests" ADD COLUMN "attachment_mime_type" text;--> statement-breakpoint
ALTER TABLE "time_entries" ADD COLUMN "billable" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "time_entries" ADD COLUMN "timesheet_id" uuid;--> statement-breakpoint
ALTER TABLE "leave_blackout_dates" ADD CONSTRAINT "leave_blackout_dates_leave_policy_id_leave_policies_id_fk" FOREIGN KEY ("leave_policy_id") REFERENCES "public"."leave_policies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "overtime_requests" ADD CONSTRAINT "overtime_requests_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "overtime_requests" ADD CONSTRAINT "overtime_requests_reviewer_id_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift_assignments" ADD CONSTRAINT "shift_assignments_shift_id_shifts_id_fk" FOREIGN KEY ("shift_id") REFERENCES "public"."shifts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift_assignments" ADD CONSTRAINT "shift_assignments_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift_assignments" ADD CONSTRAINT "shift_assignments_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift_roster_days" ADD CONSTRAINT "shift_roster_days_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift_roster_days" ADD CONSTRAINT "shift_roster_days_shift_id_shifts_id_fk" FOREIGN KEY ("shift_id") REFERENCES "public"."shifts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift_swap_requests" ADD CONSTRAINT "shift_swap_requests_requester_employee_id_employees_id_fk" FOREIGN KEY ("requester_employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift_swap_requests" ADD CONSTRAINT "shift_swap_requests_target_employee_id_employees_id_fk" FOREIGN KEY ("target_employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift_swap_requests" ADD CONSTRAINT "shift_swap_requests_requester_shift_id_shifts_id_fk" FOREIGN KEY ("requester_shift_id") REFERENCES "public"."shifts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift_swap_requests" ADD CONSTRAINT "shift_swap_requests_target_shift_id_shifts_id_fk" FOREIGN KEY ("target_shift_id") REFERENCES "public"."shifts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shift_swap_requests" ADD CONSTRAINT "shift_swap_requests_reviewer_id_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timesheets" ADD CONSTRAINT "timesheets_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timesheets" ADD CONSTRAINT "timesheets_reviewer_id_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "leave_blackout_dates_policy_idx" ON "leave_blackout_dates" USING btree ("leave_policy_id");--> statement-breakpoint
CREATE INDEX "overtime_requests_employee_idx" ON "overtime_requests" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "overtime_requests_status_idx" ON "overtime_requests" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "overtime_requests_employee_date_pending_uidx" ON "overtime_requests" USING btree ("employee_id","work_date") WHERE "overtime_requests"."status" in ('PENDING', 'APPROVED');--> statement-breakpoint
CREATE INDEX "shift_assignments_employee_idx" ON "shift_assignments" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "shift_assignments_department_idx" ON "shift_assignments" USING btree ("department_id");--> statement-breakpoint
CREATE INDEX "shift_assignments_shift_idx" ON "shift_assignments" USING btree ("shift_id");--> statement-breakpoint
CREATE UNIQUE INDEX "shift_roster_days_employee_date_uidx" ON "shift_roster_days" USING btree ("employee_id","work_date");--> statement-breakpoint
CREATE INDEX "shift_roster_days_date_idx" ON "shift_roster_days" USING btree ("work_date");--> statement-breakpoint
CREATE INDEX "shift_swap_requests_requester_idx" ON "shift_swap_requests" USING btree ("requester_employee_id");--> statement-breakpoint
CREATE INDEX "shift_swap_requests_status_idx" ON "shift_swap_requests" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "shifts_code_uidx" ON "shifts" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "timesheets_employee_period_uidx" ON "timesheets" USING btree ("employee_id","period_start","period_end");--> statement-breakpoint
CREATE INDEX "timesheets_status_idx" ON "timesheets" USING btree ("status");--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_shift_id_shifts_id_fk" FOREIGN KEY ("shift_id") REFERENCES "public"."shifts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "holidays" ADD CONSTRAINT "holidays_office_id_offices_id_fk" FOREIGN KEY ("office_id") REFERENCES "public"."offices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_timesheet_id_timesheets_id_fk" FOREIGN KEY ("timesheet_id") REFERENCES "public"."timesheets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
INSERT INTO "permissions" ("key", "description")
VALUES
	('shifts.read_self', 'shifts.read_self'),
	('shifts.read_team', 'shifts.read_team'),
	('shifts.manage', 'shifts.manage'),
	('shifts.approve', 'shifts.approve'),
	('overtime.approve', 'overtime.approve'),
	('timesheets.approve', 'timesheets.approve'),
	('leave.adjust', 'leave.adjust')
ON CONFLICT ("key") DO NOTHING;--> statement-breakpoint
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT roles."id", permissions."id"
FROM "role_definitions" AS roles
CROSS JOIN "permissions"
WHERE permissions."key" IN (
	'shifts.read_self',
	'shifts.read_team',
	'shifts.manage',
	'shifts.approve',
	'overtime.approve',
	'timesheets.approve',
	'leave.adjust'
)
AND roles."key" IN ('SUPER_ADMIN', 'ADMIN', 'HR')
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT roles."id", permissions."id"
FROM "role_definitions" AS roles
CROSS JOIN "permissions"
WHERE permissions."key" IN (
	'shifts.read_self',
	'shifts.read_team',
	'shifts.approve',
	'overtime.approve',
	'timesheets.approve'
)
AND roles."key" IN ('MANAGER', 'TEAM_LEAD')
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT roles."id", permissions."id"
FROM "role_definitions" AS roles
CROSS JOIN "permissions"
WHERE permissions."key" = 'shifts.read_self'
AND roles."key" IN ('EMPLOYEE', 'VIEWER')
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "shifts" ("name", "code", "category", "start_time", "end_time", "crosses_midnight", "break_minutes", "week_off_days", "overtime_eligible", "min_staffing")
SELECT 'General', 'GEN', 'GENERAL', '09:30:00', '18:30:00', false, 60, '[0,6]'::jsonb, true, 1
WHERE NOT EXISTS (SELECT 1 FROM "shifts" WHERE "code" = 'GEN');