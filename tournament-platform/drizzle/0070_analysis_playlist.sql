ALTER TABLE "analysis_tags" ADD COLUMN IF NOT EXISTS "playlist_token" text;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "analysis_tags_playlist_idx" ON "analysis_tags" ("playlist_token");
