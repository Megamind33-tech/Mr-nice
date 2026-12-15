ALTER TABLE "analysis_player_stats" ALTER COLUMN "match_id" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "analysis_player_stats" ADD COLUMN IF NOT EXISTS "played_on" date;
--> statement-breakpoint
ALTER TABLE "analysis_player_stats" ADD COLUMN IF NOT EXISTS "label" text;
--> statement-breakpoint
ALTER TABLE "analysis_player_stats" ADD CONSTRAINT "analysis_player_stats_where_chk" CHECK ("match_id" IS NOT NULL OR "played_on" IS NOT NULL);
