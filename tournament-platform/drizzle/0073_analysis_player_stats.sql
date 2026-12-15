ALTER TABLE "analysis_jobs" ADD COLUMN IF NOT EXISTS "published_at" timestamp;
--> statement-breakpoint
ALTER TABLE "analysis_jobs" ADD COLUMN IF NOT EXISTS "summary" jsonb;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "analysis_player_stats" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "job_id" uuid NOT NULL REFERENCES "analysis_jobs"("id") ON DELETE CASCADE,
  "match_id" uuid NOT NULL REFERENCES "matches"("id") ON DELETE CASCADE,
  "player_id" uuid NOT NULL REFERENCES "players"("id") ON DELETE CASCADE,
  "track_id" integer NOT NULL,
  "metrics" jsonb NOT NULL,
  "rating" integer,
  "rating_parts" jsonb,
  "rating_reason" text,
  "rating_basis" text,
  "created_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "analysis_player_stats_job_player_unique" UNIQUE ("job_id", "player_id"),
  CONSTRAINT "analysis_player_stats_rating_chk" CHECK ("rating" IS NULL OR "rating" BETWEEN 10 AND 100)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "analysis_player_stats_player_idx" ON "analysis_player_stats" ("player_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "analysis_player_stats_match_idx" ON "analysis_player_stats" ("match_id");
