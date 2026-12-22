CREATE TABLE "career_paths" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"from_designation_id" uuid,
	"to_designation_id" uuid,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "certificates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"enrollment_id" uuid NOT NULL,
	"employee_id" uuid NOT NULL,
	"course_id" uuid NOT NULL,
	"issued_on" date NOT NULL,
	"expires_on" date
);
--> statement-breakpoint
CREATE TABLE "course_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "course_enrollments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" uuid NOT NULL,
	"employee_id" uuid NOT NULL,
	"status" text DEFAULT 'ENROLLED' NOT NULL,
	"progress" numeric(5, 2) DEFAULT '0.00' NOT NULL,
	"score" integer,
	"enrolled_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "courses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"category_id" uuid,
	"instructor_name" text,
	"owner_employee_id" uuid,
	"delivery" text NOT NULL,
	"mandatory" boolean DEFAULT false NOT NULL,
	"external_url" text,
	"duration_hours" numeric(6, 2),
	"status" text DEFAULT 'PUBLISHED' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "critical_roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"designation_id" uuid,
	"department_id" uuid,
	"incumbent_employee_id" uuid,
	"risk_level" text DEFAULT 'MEDIUM' NOT NULL,
	"notes" text,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "development_plan_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plan_id" uuid NOT NULL,
	"title" text NOT NULL,
	"skill_id" uuid,
	"course_id" uuid,
	"status" text DEFAULT 'OPEN' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "development_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" uuid NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'ACTIVE' NOT NULL,
	"target_date" date,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employee_skills" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" uuid NOT NULL,
	"skill_id" uuid NOT NULL,
	"level" integer NOT NULL,
	"assessed_by_employee_id" uuid,
	"assessed_on" date NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "goal_checkins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"objective_id" uuid NOT NULL,
	"employee_id" uuid NOT NULL,
	"progress" numeric(5, 2) NOT NULL,
	"confidence" integer NOT NULL,
	"comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "goal_comments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"objective_id" uuid NOT NULL,
	"employee_id" uuid NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "key_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"objective_id" uuid NOT NULL,
	"title" text NOT NULL,
	"target_value" numeric(14, 2) NOT NULL,
	"current_value" numeric(14, 2) DEFAULT '0.00' NOT NULL,
	"unit" text DEFAULT '%' NOT NULL,
	"progress" numeric(5, 2) DEFAULT '0.00' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "learning_path_courses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"path_id" uuid NOT NULL,
	"course_id" uuid NOT NULL,
	"sort_order" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "learning_paths" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "objectives" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"level" text NOT NULL,
	"owner_employee_id" uuid,
	"department_id" uuid,
	"parent_id" uuid,
	"period_kind" text NOT NULL,
	"year" integer NOT NULL,
	"quarter" integer,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"visibility" text DEFAULT 'ORGANIZATION' NOT NULL,
	"progress" numeric(5, 2) DEFAULT '0.00' NOT NULL,
	"confidence" integer DEFAULT 50 NOT NULL,
	"due_date" date,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "performance_cycles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"template_id" uuid NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"opened_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "performance_responses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"review_id" uuid NOT NULL,
	"reviewer_employee_id" uuid NOT NULL,
	"reviewer_role" text NOT NULL,
	"question_id" uuid NOT NULL,
	"rating" integer,
	"comment" text
);
--> statement-breakpoint
CREATE TABLE "performance_reviewers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"review_id" uuid NOT NULL,
	"reviewer_employee_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"submitted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "performance_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cycle_id" uuid NOT NULL,
	"employee_id" uuid NOT NULL,
	"manager_id" uuid,
	"status" text DEFAULT 'SELF_REVIEW' NOT NULL,
	"overall_rating" integer,
	"strengths" text,
	"improvements" text,
	"achievements" text,
	"development_notes" text,
	"manager_feedback" text,
	"employee_comments" text,
	"hr_notes" text,
	"finalized_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review_template_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"template_id" uuid NOT NULL,
	"prompt" text NOT NULL,
	"kind" text NOT NULL,
	"sort_order" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"rating_scale_max" integer DEFAULT 5 NOT NULL,
	"include_self" boolean DEFAULT true NOT NULL,
	"include_manager" boolean DEFAULT true NOT NULL,
	"include_peer" boolean DEFAULT true NOT NULL,
	"include_upward" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "skills" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "succession_candidates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"role_id" uuid NOT NULL,
	"employee_id" uuid NOT NULL,
	"readiness" text NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "training_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" uuid NOT NULL,
	"title" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"location" text,
	"capacity" integer
);
--> statement-breakpoint
ALTER TABLE "career_paths" ADD CONSTRAINT "career_paths_from_designation_id_designations_id_fk" FOREIGN KEY ("from_designation_id") REFERENCES "public"."designations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "career_paths" ADD CONSTRAINT "career_paths_to_designation_id_designations_id_fk" FOREIGN KEY ("to_designation_id") REFERENCES "public"."designations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_enrollment_id_course_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES "public"."course_enrollments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_enrollments" ADD CONSTRAINT "course_enrollments_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_enrollments" ADD CONSTRAINT "course_enrollments_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_category_id_course_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."course_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_owner_employee_id_employees_id_fk" FOREIGN KEY ("owner_employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "critical_roles" ADD CONSTRAINT "critical_roles_designation_id_designations_id_fk" FOREIGN KEY ("designation_id") REFERENCES "public"."designations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "critical_roles" ADD CONSTRAINT "critical_roles_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "critical_roles" ADD CONSTRAINT "critical_roles_incumbent_employee_id_employees_id_fk" FOREIGN KEY ("incumbent_employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "development_plan_items" ADD CONSTRAINT "development_plan_items_plan_id_development_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."development_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "development_plan_items" ADD CONSTRAINT "development_plan_items_skill_id_skills_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skills"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "development_plan_items" ADD CONSTRAINT "development_plan_items_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "development_plans" ADD CONSTRAINT "development_plans_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_skills" ADD CONSTRAINT "employee_skills_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_skills" ADD CONSTRAINT "employee_skills_skill_id_skills_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skills"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_skills" ADD CONSTRAINT "employee_skills_assessed_by_employee_id_employees_id_fk" FOREIGN KEY ("assessed_by_employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goal_checkins" ADD CONSTRAINT "goal_checkins_objective_id_objectives_id_fk" FOREIGN KEY ("objective_id") REFERENCES "public"."objectives"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goal_checkins" ADD CONSTRAINT "goal_checkins_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goal_comments" ADD CONSTRAINT "goal_comments_objective_id_objectives_id_fk" FOREIGN KEY ("objective_id") REFERENCES "public"."objectives"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goal_comments" ADD CONSTRAINT "goal_comments_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "key_results" ADD CONSTRAINT "key_results_objective_id_objectives_id_fk" FOREIGN KEY ("objective_id") REFERENCES "public"."objectives"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_path_courses" ADD CONSTRAINT "learning_path_courses_path_id_learning_paths_id_fk" FOREIGN KEY ("path_id") REFERENCES "public"."learning_paths"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_path_courses" ADD CONSTRAINT "learning_path_courses_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "objectives" ADD CONSTRAINT "objectives_owner_employee_id_employees_id_fk" FOREIGN KEY ("owner_employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "objectives" ADD CONSTRAINT "objectives_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "objectives" ADD CONSTRAINT "objectives_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_cycles" ADD CONSTRAINT "performance_cycles_template_id_review_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."review_templates"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_responses" ADD CONSTRAINT "performance_responses_review_id_performance_reviews_id_fk" FOREIGN KEY ("review_id") REFERENCES "public"."performance_reviews"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_responses" ADD CONSTRAINT "performance_responses_reviewer_employee_id_employees_id_fk" FOREIGN KEY ("reviewer_employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_responses" ADD CONSTRAINT "performance_responses_question_id_review_template_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."review_template_questions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_reviewers" ADD CONSTRAINT "performance_reviewers_review_id_performance_reviews_id_fk" FOREIGN KEY ("review_id") REFERENCES "public"."performance_reviews"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_reviewers" ADD CONSTRAINT "performance_reviewers_reviewer_employee_id_employees_id_fk" FOREIGN KEY ("reviewer_employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_reviews" ADD CONSTRAINT "performance_reviews_cycle_id_performance_cycles_id_fk" FOREIGN KEY ("cycle_id") REFERENCES "public"."performance_cycles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_reviews" ADD CONSTRAINT "performance_reviews_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_reviews" ADD CONSTRAINT "performance_reviews_manager_id_employees_id_fk" FOREIGN KEY ("manager_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_template_questions" ADD CONSTRAINT "review_template_questions_template_id_review_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."review_templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "succession_candidates" ADD CONSTRAINT "succession_candidates_role_id_critical_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."critical_roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "succession_candidates" ADD CONSTRAINT "succession_candidates_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "career_paths_name_uidx" ON "career_paths" USING btree ("name");--> statement-breakpoint
CREATE UNIQUE INDEX "certificates_enrollment_uidx" ON "certificates" USING btree ("enrollment_id");--> statement-breakpoint
CREATE INDEX "certificates_employee_id_idx" ON "certificates" USING btree ("employee_id");--> statement-breakpoint
CREATE UNIQUE INDEX "course_categories_name_uidx" ON "course_categories" USING btree ("name");--> statement-breakpoint
CREATE UNIQUE INDEX "course_enrollments_course_employee_uidx" ON "course_enrollments" USING btree ("course_id","employee_id");--> statement-breakpoint
CREATE INDEX "course_enrollments_employee_id_idx" ON "course_enrollments" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "courses_status_idx" ON "courses" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "critical_roles_title_uidx" ON "critical_roles" USING btree ("title");--> statement-breakpoint
CREATE INDEX "development_plan_items_plan_id_idx" ON "development_plan_items" USING btree ("plan_id");--> statement-breakpoint
CREATE INDEX "development_plans_employee_id_idx" ON "development_plans" USING btree ("employee_id");--> statement-breakpoint
CREATE UNIQUE INDEX "employee_skills_employee_skill_uidx" ON "employee_skills" USING btree ("employee_id","skill_id");--> statement-breakpoint
CREATE INDEX "goal_checkins_objective_id_idx" ON "goal_checkins" USING btree ("objective_id");--> statement-breakpoint
CREATE INDEX "goal_comments_objective_id_idx" ON "goal_comments" USING btree ("objective_id");--> statement-breakpoint
CREATE INDEX "key_results_objective_id_idx" ON "key_results" USING btree ("objective_id");--> statement-breakpoint
CREATE UNIQUE INDEX "learning_path_courses_path_course_uidx" ON "learning_path_courses" USING btree ("path_id","course_id");--> statement-breakpoint
CREATE UNIQUE INDEX "learning_paths_name_uidx" ON "learning_paths" USING btree ("name");--> statement-breakpoint
CREATE INDEX "objectives_owner_idx" ON "objectives" USING btree ("owner_employee_id");--> statement-breakpoint
CREATE INDEX "objectives_status_idx" ON "objectives" USING btree ("status");--> statement-breakpoint
CREATE INDEX "objectives_parent_idx" ON "objectives" USING btree ("parent_id");--> statement-breakpoint
CREATE UNIQUE INDEX "performance_cycles_name_uidx" ON "performance_cycles" USING btree ("name");--> statement-breakpoint
CREATE INDEX "performance_cycles_status_idx" ON "performance_cycles" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "performance_responses_review_reviewer_question_uidx" ON "performance_responses" USING btree ("review_id","reviewer_employee_id","question_id");--> statement-breakpoint
CREATE UNIQUE INDEX "performance_reviewers_review_reviewer_uidx" ON "performance_reviewers" USING btree ("review_id","reviewer_employee_id");--> statement-breakpoint
CREATE INDEX "performance_reviewers_reviewer_idx" ON "performance_reviewers" USING btree ("reviewer_employee_id");--> statement-breakpoint
CREATE UNIQUE INDEX "performance_reviews_cycle_employee_uidx" ON "performance_reviews" USING btree ("cycle_id","employee_id");--> statement-breakpoint
CREATE INDEX "performance_reviews_employee_id_idx" ON "performance_reviews" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "performance_reviews_status_idx" ON "performance_reviews" USING btree ("status");--> statement-breakpoint
CREATE INDEX "review_template_questions_template_id_idx" ON "review_template_questions" USING btree ("template_id");--> statement-breakpoint
CREATE UNIQUE INDEX "review_templates_name_uidx" ON "review_templates" USING btree ("name");--> statement-breakpoint
CREATE UNIQUE INDEX "skills_name_uidx" ON "skills" USING btree ("name");--> statement-breakpoint
CREATE UNIQUE INDEX "succession_candidates_role_employee_uidx" ON "succession_candidates" USING btree ("role_id","employee_id");--> statement-breakpoint
CREATE INDEX "training_sessions_course_id_idx" ON "training_sessions" USING btree ("course_id");--> statement-breakpoint
INSERT INTO "permissions" ("key", "description")
VALUES
	('performance.read_self', 'performance.read_self'),
	('performance.review', 'performance.review'),
	('performance.manage', 'performance.manage'),
	('goals.read_self', 'goals.read_self'),
	('goals.manage', 'goals.manage'),
	('learning.read_self', 'learning.read_self'),
	('learning.manage', 'learning.manage'),
	('skills.read_self', 'skills.read_self'),
	('skills.manage', 'skills.manage'),
	('career.read_self', 'career.read_self'),
	('succession.manage', 'succession.manage')
ON CONFLICT ("key") DO NOTHING;--> statement-breakpoint
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT roles."id", permissions."id"
FROM "role_definitions" AS roles
CROSS JOIN "permissions"
WHERE permissions."key" IN (
	'performance.read_self',
	'performance.review',
	'performance.manage',
	'goals.read_self',
	'goals.manage',
	'learning.read_self',
	'learning.manage',
	'skills.read_self',
	'skills.manage',
	'career.read_self',
	'succession.manage'
)
AND roles."key" IN ('SUPER_ADMIN', 'ADMIN', 'HR')
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT roles."id", permissions."id"
FROM "role_definitions" AS roles
CROSS JOIN "permissions"
WHERE permissions."key" IN (
	'performance.read_self',
	'performance.review',
	'goals.read_self',
	'learning.read_self',
	'skills.read_self',
	'career.read_self'
)
AND roles."key" IN ('MANAGER', 'TEAM_LEAD')
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT roles."id", permissions."id"
FROM "role_definitions" AS roles
CROSS JOIN "permissions"
WHERE permissions."key" IN (
	'performance.read_self',
	'goals.read_self',
	'learning.read_self',
	'skills.read_self',
	'career.read_self'
)
AND roles."key" = 'EMPLOYEE'
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "skills" ("name", "category", "is_active")
VALUES
	('Communication', 'Core', true),
	('Problem solving', 'Core', true),
	('Collaboration', 'Core', true),
	('Technical delivery', 'Technical', true)
ON CONFLICT ("name") DO NOTHING;--> statement-breakpoint
INSERT INTO "course_categories" ("name", "is_active")
VALUES
	('Compliance', true),
	('Technical', true),
	('Leadership', true)
ON CONFLICT ("name") DO NOTHING;