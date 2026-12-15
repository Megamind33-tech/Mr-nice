CREATE TABLE IF NOT EXISTS "analysis_moments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"track_id" integer NOT NULL,
	"kind" text NOT NULL,
	"label" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"start_sec" real NOT NULL,
	"end_sec" real NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "analysis_moments" ADD CONSTRAINT "analysis_moments_job_id_analysis_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."analysis_jobs"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "analysis_moments" ADD CONSTRAINT "analysis_moments_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "analysis_moments_player_idx" ON "analysis_moments" USING btree ("player_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "analysis_moments_job_idx" ON "analysis_moments" USING btree ("job_id");
--> statement-breakpoint
ALTER TABLE "analysis_moments" ADD CONSTRAINT "analysis_moments_len_chk" CHECK ("end_sec" > "start_sec");
