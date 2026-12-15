ALTER TABLE "analysis_jobs" ADD COLUMN IF NOT EXISTS "sync" jsonb;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "analysis_public" boolean DEFAULT true NOT NULL;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "data_terms_at" timestamp;
