CREATE TABLE "business_units" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cost_centers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_grades" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"rank" integer DEFAULT 1 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_levels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"rank" integer DEFAULT 1 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "legal_entities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"country" text DEFAULT 'IN' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "offices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"legal_entity_id" uuid,
	"city" text,
	"country" text,
	"timezone" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "org_teams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"department_id" uuid,
	"lead_employee_id" uuid,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employee_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" uuid NOT NULL,
	"category" text NOT NULL,
	"title" text NOT NULL,
	"file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"storage_key" text NOT NULL,
	"expires_on" date,
	"uploaded_by" uuid NOT NULL,
	"is_archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employee_financial_profiles" (
	"employee_id" uuid PRIMARY KEY NOT NULL,
	"bank_name" text,
	"account_holder_name" text,
	"account_number" text,
	"ifsc_code" text,
	"pan_number" text,
	"tax_regime" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employee_personal_profiles" (
	"employee_id" uuid PRIMARY KEY NOT NULL,
	"date_of_birth" date,
	"gender" text,
	"personal_email" text,
	"address_line1" text,
	"address_line2" text,
	"city" text,
	"state" text,
	"postal_code" text,
	"country" text,
	"nationality" text,
	"emergency_contact_name" text,
	"emergency_contact_phone" text,
	"emergency_contact_relation" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employee_professional_profiles" (
	"employee_id" uuid PRIMARY KEY NOT NULL,
	"skills" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"qualifications" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"certifications" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"languages" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"previous_experience" text,
	"job_description" text,
	"professional_interests" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employment_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" uuid NOT NULL,
	"event_type" text NOT NULL,
	"effective_date" date NOT NULL,
	"from_value" text,
	"to_value" text,
	"notes" text,
	"actor_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profile_correction_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"employee_id" uuid NOT NULL,
	"field_name" text NOT NULL,
	"current_value" text,
	"requested_value" text NOT NULL,
	"reason" text NOT NULL,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"reviewer_id" uuid,
	"reviewed_at" timestamp with time zone,
	"review_comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "departments" ADD COLUMN "parent_department_id" uuid;--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "secondary_manager_id" uuid;--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "confirmation_date" date;--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "probation_end_date" date;--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "legal_entity_id" uuid;--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "office_id" uuid;--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "business_unit_id" uuid;--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "cost_center_id" uuid;--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "job_grade_id" uuid;--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN "job_level_id" uuid;--> statement-breakpoint
ALTER TABLE "offices" ADD CONSTRAINT "offices_legal_entity_id_legal_entities_id_fk" FOREIGN KEY ("legal_entity_id") REFERENCES "public"."legal_entities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_teams" ADD CONSTRAINT "org_teams_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_teams" ADD CONSTRAINT "org_teams_lead_employee_id_employees_id_fk" FOREIGN KEY ("lead_employee_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_documents" ADD CONSTRAINT "employee_documents_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_documents" ADD CONSTRAINT "employee_documents_uploaded_by_user_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_financial_profiles" ADD CONSTRAINT "employee_financial_profiles_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_personal_profiles" ADD CONSTRAINT "employee_personal_profiles_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_professional_profiles" ADD CONSTRAINT "employee_professional_profiles_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employment_history" ADD CONSTRAINT "employment_history_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employment_history" ADD CONSTRAINT "employment_history_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile_correction_requests" ADD CONSTRAINT "profile_correction_requests_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile_correction_requests" ADD CONSTRAINT "profile_correction_requests_reviewer_id_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "business_units_code_uidx" ON "business_units" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "cost_centers_code_uidx" ON "cost_centers" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "job_grades_code_uidx" ON "job_grades" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "job_levels_code_uidx" ON "job_levels" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "legal_entities_code_uidx" ON "legal_entities" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "offices_code_uidx" ON "offices" USING btree ("code");--> statement-breakpoint
CREATE INDEX "offices_legal_entity_id_idx" ON "offices" USING btree ("legal_entity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "org_teams_name_uidx" ON "org_teams" USING btree ("name");--> statement-breakpoint
CREATE INDEX "org_teams_department_id_idx" ON "org_teams" USING btree ("department_id");--> statement-breakpoint
CREATE INDEX "employee_documents_employee_idx" ON "employee_documents" USING btree ("employee_id");--> statement-breakpoint
CREATE UNIQUE INDEX "employee_documents_storage_key_uidx" ON "employee_documents" USING btree ("storage_key");--> statement-breakpoint
CREATE INDEX "employment_history_employee_idx" ON "employment_history" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "employment_history_effective_idx" ON "employment_history" USING btree ("effective_date");--> statement-breakpoint
CREATE INDEX "profile_correction_requests_employee_idx" ON "profile_correction_requests" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "profile_correction_requests_status_idx" ON "profile_correction_requests" USING btree ("status");--> statement-breakpoint
ALTER TABLE "departments" ADD CONSTRAINT "departments_parent_department_id_departments_id_fk" FOREIGN KEY ("parent_department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employees" ADD CONSTRAINT "employees_secondary_manager_id_employees_id_fk" FOREIGN KEY ("secondary_manager_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employees" ADD CONSTRAINT "employees_legal_entity_id_legal_entities_id_fk" FOREIGN KEY ("legal_entity_id") REFERENCES "public"."legal_entities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employees" ADD CONSTRAINT "employees_office_id_offices_id_fk" FOREIGN KEY ("office_id") REFERENCES "public"."offices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employees" ADD CONSTRAINT "employees_business_unit_id_business_units_id_fk" FOREIGN KEY ("business_unit_id") REFERENCES "public"."business_units"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employees" ADD CONSTRAINT "employees_cost_center_id_cost_centers_id_fk" FOREIGN KEY ("cost_center_id") REFERENCES "public"."cost_centers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employees" ADD CONSTRAINT "employees_job_grade_id_job_grades_id_fk" FOREIGN KEY ("job_grade_id") REFERENCES "public"."job_grades"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employees" ADD CONSTRAINT "employees_job_level_id_job_levels_id_fk" FOREIGN KEY ("job_level_id") REFERENCES "public"."job_levels"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "departments_parent_department_id_idx" ON "departments" USING btree ("parent_department_id");--> statement-breakpoint
CREATE INDEX "employees_office_id_idx" ON "employees" USING btree ("office_id");--> statement-breakpoint
CREATE INDEX "employees_legal_entity_id_idx" ON "employees" USING btree ("legal_entity_id");--> statement-breakpoint
CREATE INDEX "employees_joining_date_idx" ON "employees" USING btree ("joining_date");--> statement-breakpoint
INSERT INTO "employment_history" ("employee_id", "event_type", "effective_date", "to_value", "notes")
SELECT "id", 'JOINING', "joining_date", "employment_status", 'Backfilled from existing employee record'
FROM "employees"
WHERE NOT EXISTS (
	SELECT 1 FROM "employment_history" AS history
	WHERE history."employee_id" = "employees"."id" AND history."event_type" = 'JOINING'
);--> statement-breakpoint
INSERT INTO "permissions" ("key", "description")
VALUES
	('employees.export', 'employees.export'),
	('employees.view_sensitive', 'employees.view_sensitive'),
	('employees.view_financial', 'employees.view_financial'),
	('documents.read_self', 'documents.read_self'),
	('documents.manage', 'documents.manage'),
	('organization.manage', 'organization.manage')
ON CONFLICT ("key") DO NOTHING;--> statement-breakpoint
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT roles."id", permissions."id"
FROM "role_definitions" AS roles
CROSS JOIN "permissions"
WHERE permissions."key" IN (
	'employees.export',
	'employees.view_sensitive',
	'employees.view_financial',
	'documents.read_self',
	'documents.manage',
	'organization.manage'
)
AND roles."key" IN ('SUPER_ADMIN', 'ADMIN', 'HR')
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT roles."id", permissions."id"
FROM "role_definitions" AS roles
CROSS JOIN "permissions"
WHERE permissions."key" IN ('employees.view_sensitive', 'documents.read_self')
AND roles."key" IN ('MANAGER', 'TEAM_LEAD', 'EMPLOYEE')
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT roles."id", permissions."id"
FROM "role_definitions" AS roles
CROSS JOIN "permissions"
WHERE permissions."key" = 'documents.read_self'
AND roles."key" = 'VIEWER'
ON CONFLICT DO NOTHING;