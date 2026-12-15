ALTER TABLE "analysis_tags" ADD COLUMN IF NOT EXISTS "share_token" text;
--> statement-breakpoint
ALTER TABLE "analysis_tags" ADD CONSTRAINT "analysis_tags_share_token_unique" UNIQUE ("share_token");
--> statement-breakpoint
ALTER TABLE "analysis_jobs" ADD COLUMN IF NOT EXISTS "halftime_sec" real;
