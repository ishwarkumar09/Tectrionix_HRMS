ALTER TABLE "notifications" ADD COLUMN "dedupe_key" text;--> statement-breakpoint
UPDATE "notifications" SET "dedupe_key" = "type" || ':' || COALESCE("entity_id"::text, "id"::text) WHERE "dedupe_key" IS NULL;--> statement-breakpoint
DROP INDEX IF EXISTS "notifications_user_type_entity_uidx";--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_user_dedupe_uidx" ON "notifications" USING btree ("user_id","dedupe_key");
