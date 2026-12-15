ALTER TABLE "analysis_player_stats" ADD COLUMN IF NOT EXISTS "needs_review" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "analysis_player_stats" ADD COLUMN IF NOT EXISTS "review_note" text;
