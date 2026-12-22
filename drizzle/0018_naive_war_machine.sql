CREATE TABLE "app_error_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"digest" text,
	"message" text NOT NULL,
	"path" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "organization_settings" ADD COLUMN "audit_retention_days" integer DEFAULT 2555 NOT NULL;--> statement-breakpoint
ALTER TABLE "organization_settings" ADD COLUMN "document_retention_days" integer DEFAULT 2555 NOT NULL;--> statement-breakpoint
CREATE INDEX "app_error_events_created_at_idx" ON "app_error_events" USING btree ("created_at");