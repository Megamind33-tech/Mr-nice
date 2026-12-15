ALTER TABLE "analysis_jobs" ADD COLUMN IF NOT EXISTS "report_token" text;
--> statement-breakpoint
ALTER TABLE "analysis_jobs" ADD CONSTRAINT "analysis_jobs_report_token_unique" UNIQUE ("report_token");
