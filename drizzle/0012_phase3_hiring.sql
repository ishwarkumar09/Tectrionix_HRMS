CREATE TABLE "application_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"from_stage" text,
	"to_stage" text NOT NULL,
	"notes" text,
	"actor_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "candidate_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid NOT NULL,
	"posting_id" uuid NOT NULL,
	"stage" text DEFAULT 'APPLIED' NOT NULL,
	"applied_on" date NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "candidates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text,
	"source" text,
	"resume_storage_key" text,
	"resume_file_name" text,
	"resume_mime_type" text,
	"hired_employee_id" uuid,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exit_clearance_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exit_request_id" uuid NOT NULL,
	"title" text NOT NULL,
	"owner_role" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"notes" text,
	"completed_at" timestamp with time zone,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exit_interviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exit_request_id" uuid NOT NULL,
	"conducted_on" date NOT NULL,
	"interviewer_employee_id" uuid,
	"would_recommend" boolean,
	"reason_for_leaving" text,
	"feedback" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exit_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'PENDING_MANAGER' NOT NULL,
	"reason" text NOT NULL,
	"last_working_day" date NOT NULL,
	"requested_by_employee_id" uuid,
	"manager_note" text,
	"hr_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "interview_feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"interview_id" uuid NOT NULL,
	"recommendation" text NOT NULL,
	"rating" integer NOT NULL,
	"comments" text,
	"submitted_by_employee_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "interviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"interviewer_employee_id" uuid NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"mode" text DEFAULT 'VIDEO' NOT NULL,
	"status" text DEFAULT 'SCHEDULED' NOT NULL,
	"location" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_offers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"candidate_id" uuid NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"job_title" text NOT NULL,
	"joining_date" date NOT NULL,
	"employment_type" text NOT NULL,
	"probation_months" integer DEFAULT 3 NOT NULL,
	"compensation_note" text,
	"letter_storage_key" text,
	"letter_file_name" text,
	"letter_mime_type" text,
	"hired_employee_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_postings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"requisition_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"published_at" timestamp with time zone,
	"closes_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_requisitions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"department_id" uuid,
	"designation_id" uuid,
	"openings" integer DEFAULT 1 NOT NULL,
	"employment_type" text NOT NULL,
	"work_location" text DEFAULT 'OFFICE' NOT NULL,
	"reason" text,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"requested_by_employee_id" uuid,
	"hiring_manager_id" uuid,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "onboarding_cases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" uuid NOT NULL,
	"candidate_id" uuid,
	"template_id" uuid,
	"status" text DEFAULT 'IN_PROGRESS' NOT NULL,
	"started_on" date NOT NULL,
	"completed_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "onboarding_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"case_id" uuid NOT NULL,
	"title" text NOT NULL,
	"owner_role" text NOT NULL,
	"owner_employee_id" uuid,
	"due_date" date,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"completed_at" timestamp with time zone,
	"completed_by_employee_id" uuid,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "onboarding_template_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"template_id" uuid NOT NULL,
	"title" text NOT NULL,
	"owner_role" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"due_offset_days" integer DEFAULT 7 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "onboarding_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "probation_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" uuid NOT NULL,
	"review_date" date NOT NULL,
	"recommendation" text NOT NULL,
	"extend_to" date,
	"notes" text,
	"status" text DEFAULT 'SUBMITTED' NOT NULL,
	"submitted_by_employee_id" uuid,
	"reviewed_by_user_id" uuid,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "application_events" ADD CONSTRAINT "application_events_application_id_candidate_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."candidate_applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "application_events" ADD CONSTRAINT "application_events_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "candidate_applications" ADD CONSTRAINT "candidate_applications_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "candidate_applications" ADD CONSTRAINT "candidate_applications_posting_id_job_postings_id_fk" FOREIGN KEY ("posting_id") REFERENCES "public"."job_postings"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "candidates" ADD CONSTRAINT "candidates_hired_employee_id_employees_id_fk" FOREIGN KEY ("hired_employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exit_clearance_items" ADD CONSTRAINT "exit_clearance_items_exit_request_id_exit_requests_id_fk" FOREIGN KEY ("exit_request_id") REFERENCES "public"."exit_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exit_interviews" ADD CONSTRAINT "exit_interviews_exit_request_id_exit_requests_id_fk" FOREIGN KEY ("exit_request_id") REFERENCES "public"."exit_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exit_interviews" ADD CONSTRAINT "exit_interviews_interviewer_employee_id_employees_id_fk" FOREIGN KEY ("interviewer_employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exit_requests" ADD CONSTRAINT "exit_requests_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exit_requests" ADD CONSTRAINT "exit_requests_requested_by_employee_id_employees_id_fk" FOREIGN KEY ("requested_by_employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interview_feedback" ADD CONSTRAINT "interview_feedback_interview_id_interviews_id_fk" FOREIGN KEY ("interview_id") REFERENCES "public"."interviews"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interview_feedback" ADD CONSTRAINT "interview_feedback_submitted_by_employee_id_employees_id_fk" FOREIGN KEY ("submitted_by_employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_application_id_candidate_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."candidate_applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_interviewer_employee_id_employees_id_fk" FOREIGN KEY ("interviewer_employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_offers" ADD CONSTRAINT "job_offers_application_id_candidate_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."candidate_applications"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_offers" ADD CONSTRAINT "job_offers_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_offers" ADD CONSTRAINT "job_offers_hired_employee_id_employees_id_fk" FOREIGN KEY ("hired_employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_postings" ADD CONSTRAINT "job_postings_requisition_id_job_requisitions_id_fk" FOREIGN KEY ("requisition_id") REFERENCES "public"."job_requisitions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_requisitions" ADD CONSTRAINT "job_requisitions_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_requisitions" ADD CONSTRAINT "job_requisitions_designation_id_designations_id_fk" FOREIGN KEY ("designation_id") REFERENCES "public"."designations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_requisitions" ADD CONSTRAINT "job_requisitions_requested_by_employee_id_employees_id_fk" FOREIGN KEY ("requested_by_employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_requisitions" ADD CONSTRAINT "job_requisitions_hiring_manager_id_employees_id_fk" FOREIGN KEY ("hiring_manager_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_cases" ADD CONSTRAINT "onboarding_cases_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_cases" ADD CONSTRAINT "onboarding_cases_candidate_id_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."candidates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_cases" ADD CONSTRAINT "onboarding_cases_template_id_onboarding_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."onboarding_templates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_tasks" ADD CONSTRAINT "onboarding_tasks_case_id_onboarding_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."onboarding_cases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_tasks" ADD CONSTRAINT "onboarding_tasks_owner_employee_id_employees_id_fk" FOREIGN KEY ("owner_employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_tasks" ADD CONSTRAINT "onboarding_tasks_completed_by_employee_id_employees_id_fk" FOREIGN KEY ("completed_by_employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "onboarding_template_tasks" ADD CONSTRAINT "onboarding_template_tasks_template_id_onboarding_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."onboarding_templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "probation_reviews" ADD CONSTRAINT "probation_reviews_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "probation_reviews" ADD CONSTRAINT "probation_reviews_submitted_by_employee_id_employees_id_fk" FOREIGN KEY ("submitted_by_employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "probation_reviews" ADD CONSTRAINT "probation_reviews_reviewed_by_user_id_user_id_fk" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "application_events_application_id_idx" ON "application_events" USING btree ("application_id");--> statement-breakpoint
CREATE UNIQUE INDEX "candidate_applications_candidate_posting_uidx" ON "candidate_applications" USING btree ("candidate_id","posting_id");--> statement-breakpoint
CREATE INDEX "candidate_applications_stage_idx" ON "candidate_applications" USING btree ("stage");--> statement-breakpoint
CREATE INDEX "candidate_applications_posting_id_idx" ON "candidate_applications" USING btree ("posting_id");--> statement-breakpoint
CREATE UNIQUE INDEX "candidates_email_uidx" ON "candidates" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "candidates_hired_employee_id_uidx" ON "candidates" USING btree ("hired_employee_id");--> statement-breakpoint
CREATE INDEX "exit_clearance_items_exit_request_id_idx" ON "exit_clearance_items" USING btree ("exit_request_id");--> statement-breakpoint
CREATE UNIQUE INDEX "exit_interviews_exit_request_id_uidx" ON "exit_interviews" USING btree ("exit_request_id");--> statement-breakpoint
CREATE INDEX "exit_requests_employee_id_idx" ON "exit_requests" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "exit_requests_status_idx" ON "exit_requests" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "interview_feedback_interview_id_uidx" ON "interview_feedback" USING btree ("interview_id");--> statement-breakpoint
CREATE INDEX "interviews_application_id_idx" ON "interviews" USING btree ("application_id");--> statement-breakpoint
CREATE INDEX "interviews_interviewer_employee_id_idx" ON "interviews" USING btree ("interviewer_employee_id");--> statement-breakpoint
CREATE INDEX "interviews_status_idx" ON "interviews" USING btree ("status");--> statement-breakpoint
CREATE INDEX "job_offers_application_id_idx" ON "job_offers" USING btree ("application_id");--> statement-breakpoint
CREATE INDEX "job_offers_status_idx" ON "job_offers" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "job_offers_hired_employee_id_uidx" ON "job_offers" USING btree ("hired_employee_id");--> statement-breakpoint
CREATE INDEX "job_postings_requisition_id_idx" ON "job_postings" USING btree ("requisition_id");--> statement-breakpoint
CREATE INDEX "job_postings_status_idx" ON "job_postings" USING btree ("status");--> statement-breakpoint
CREATE INDEX "job_requisitions_status_idx" ON "job_requisitions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "job_requisitions_department_id_idx" ON "job_requisitions" USING btree ("department_id");--> statement-breakpoint
CREATE UNIQUE INDEX "onboarding_cases_employee_id_uidx" ON "onboarding_cases" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "onboarding_cases_status_idx" ON "onboarding_cases" USING btree ("status");--> statement-breakpoint
CREATE INDEX "onboarding_tasks_case_id_idx" ON "onboarding_tasks" USING btree ("case_id");--> statement-breakpoint
CREATE INDEX "onboarding_tasks_owner_employee_id_idx" ON "onboarding_tasks" USING btree ("owner_employee_id");--> statement-breakpoint
CREATE INDEX "onboarding_template_tasks_template_id_idx" ON "onboarding_template_tasks" USING btree ("template_id");--> statement-breakpoint
CREATE INDEX "probation_reviews_employee_id_idx" ON "probation_reviews" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "probation_reviews_status_idx" ON "probation_reviews" USING btree ("status");--> statement-breakpoint
INSERT INTO "permissions" ("key", "description")
VALUES
	('hiring.read', 'hiring.read'),
	('hiring.manage', 'hiring.manage'),
	('hiring.interview', 'hiring.interview'),
	('onboarding.read_self', 'onboarding.read_self'),
	('onboarding.manage', 'onboarding.manage'),
	('lifecycle.read_self', 'lifecycle.read_self'),
	('lifecycle.approve', 'lifecycle.approve'),
	('lifecycle.manage', 'lifecycle.manage')
ON CONFLICT ("key") DO NOTHING;--> statement-breakpoint
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT roles."id", permissions."id"
FROM "role_definitions" AS roles
CROSS JOIN "permissions"
WHERE permissions."key" IN (
	'hiring.read',
	'hiring.manage',
	'hiring.interview',
	'onboarding.read_self',
	'onboarding.manage',
	'lifecycle.read_self',
	'lifecycle.approve',
	'lifecycle.manage'
)
AND roles."key" IN ('SUPER_ADMIN', 'ADMIN', 'HR')
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT roles."id", permissions."id"
FROM "role_definitions" AS roles
CROSS JOIN "permissions"
WHERE permissions."key" IN (
	'hiring.read',
	'hiring.interview',
	'onboarding.read_self',
	'lifecycle.read_self',
	'lifecycle.approve'
)
AND roles."key" = 'MANAGER'
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT roles."id", permissions."id"
FROM "role_definitions" AS roles
CROSS JOIN "permissions"
WHERE permissions."key" IN (
	'hiring.interview',
	'onboarding.read_self',
	'lifecycle.read_self'
)
AND roles."key" = 'TEAM_LEAD'
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT roles."id", permissions."id"
FROM "role_definitions" AS roles
CROSS JOIN "permissions"
WHERE permissions."key" IN (
	'onboarding.read_self',
	'lifecycle.read_self'
)
AND roles."key" = 'EMPLOYEE'
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "onboarding_templates" ("name", "is_default", "is_active")
SELECT 'Standard joining', true, true
WHERE NOT EXISTS (SELECT 1 FROM "onboarding_templates" WHERE "is_default" = true);--> statement-breakpoint
INSERT INTO "onboarding_template_tasks" ("template_id", "title", "owner_role", "sort_order", "due_offset_days")
SELECT templates."id", tasks.title, tasks.owner_role, tasks.sort_order, tasks.due_offset_days
FROM "onboarding_templates" AS templates
CROSS JOIN (
	VALUES
		('Collect identity and joining documents', 'HR', 1, 3),
		('Provision laptop and access', 'IT', 2, 2),
		('Hold manager welcome meeting', 'MANAGER', 3, 5),
		('Complete employee profile', 'EMPLOYEE', 4, 7),
		('Acknowledge workplace policies', 'EMPLOYEE', 5, 7)
) AS tasks(title, owner_role, sort_order, due_offset_days)
WHERE templates."is_default" = true
AND NOT EXISTS (
	SELECT 1 FROM "onboarding_template_tasks" WHERE "template_id" = templates."id"
);