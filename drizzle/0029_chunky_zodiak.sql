CREATE TABLE "portal_invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"token_hash" text NOT NULL,
	"invited_by" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"accepted_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"last_sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "portal_invites" ADD CONSTRAINT "portal_invites_invited_by_user_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "portal_invites_token_hash_uidx" ON "portal_invites" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "portal_invites_email_idx" ON "portal_invites" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "portal_invites_pending_email_uidx" ON "portal_invites" USING btree ("email") WHERE "portal_invites"."accepted_at" is null and "portal_invites"."revoked_at" is null;