CREATE TABLE IF NOT EXISTS "analysis_challenges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"stat_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"note" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"reply" text,
	"answered_by" uuid,
	"answered_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "analysis_challenges_status_chk" CHECK ("status" in ('open','answered')),
	CONSTRAINT "analysis_challenges_note_chk" CHECK (char_length("note") between 3 and 300)
);
--> statement-breakpoint
ALTER TABLE "analysis_challenges" ADD CONSTRAINT "analysis_challenges_stat_id_fk" FOREIGN KEY ("stat_id") REFERENCES "public"."analysis_player_stats"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "analysis_challenges" ADD CONSTRAINT "analysis_challenges_player_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "analysis_challenges" ADD CONSTRAINT "analysis_challenges_answered_by_fk" FOREIGN KEY ("answered_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "analysis_challenges_one_open_idx" ON "analysis_challenges" USING btree ("stat_id") WHERE "status" = 'open';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "analysis_challenges_player_idx" ON "analysis_challenges" USING btree ("player_id");
