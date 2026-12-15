ALTER TABLE "analysis_jobs" ALTER COLUMN "club_id" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "analysis_jobs" ADD COLUMN IF NOT EXISTS "owner_player_id" uuid REFERENCES "players"("id") ON DELETE cascade;
--> statement-breakpoint
ALTER TABLE "analysis_jobs" ADD CONSTRAINT "analysis_jobs_owner_chk" CHECK (("club_id" is not null) <> ("owner_player_id" is not null));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "analysis_jobs_owner_idx" ON "analysis_jobs" ("owner_player_id","created_at");
