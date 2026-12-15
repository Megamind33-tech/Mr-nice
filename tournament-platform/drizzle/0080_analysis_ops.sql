ALTER TABLE "analysis_jobs" ADD COLUMN IF NOT EXISTS "rights_confirmed_at" timestamp;
--> statement-breakpoint
ALTER TABLE "analysis_jobs" ADD COLUMN IF NOT EXISTS "stage_started_at" timestamp;
--> statement-breakpoint
ALTER TABLE "analysis_jobs" ADD COLUMN IF NOT EXISTS "compute_ms" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "analysis_jobs" ADD COLUMN IF NOT EXISTS "video_seconds" real;
--> statement-breakpoint
ALTER TABLE "analysis_jobs" ADD COLUMN IF NOT EXISTS "video_removed_at" timestamp;
--> statement-breakpoint
ALTER TABLE "analysis_jobs" ADD COLUMN IF NOT EXISTS "retention_warned_at" timestamp;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "analysis_coach_ratings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "stat_id" uuid NOT NULL REFERENCES "analysis_player_stats"("id") ON DELETE cascade,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "rating" integer NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "analysis_coach_ratings_stat_user_unique" UNIQUE("stat_id","user_id"),
  CONSTRAINT "analysis_coach_ratings_range_chk" CHECK ("rating" between 10 and 100)
);
