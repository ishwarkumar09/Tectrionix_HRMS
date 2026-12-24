CREATE TABLE "org_team_members" (
	"team_id" uuid NOT NULL,
	"employee_id" uuid NOT NULL,
	"role" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "org_team_members_team_id_employee_id_pk" PRIMARY KEY("team_id","employee_id")
);
--> statement-breakpoint
ALTER TABLE "org_teams" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "org_teams" ADD COLUMN "parent_team_id" uuid;--> statement-breakpoint
ALTER TABLE "org_team_members" ADD CONSTRAINT "org_team_members_team_id_org_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."org_teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_team_members" ADD CONSTRAINT "org_team_members_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "org_team_members_employee_idx" ON "org_team_members" USING btree ("employee_id");--> statement-breakpoint
ALTER TABLE "org_teams" ADD CONSTRAINT "org_teams_parent_team_id_org_teams_id_fk" FOREIGN KEY ("parent_team_id") REFERENCES "public"."org_teams"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "org_teams_parent_team_id_idx" ON "org_teams" USING btree ("parent_team_id");