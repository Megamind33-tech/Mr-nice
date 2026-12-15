ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "public_code" text;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "self_registered" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "gender" text;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "nationality" text;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "location_city" text;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "location_country" text;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "alt_positions" text;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "preferred_foot" text;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "height_cm" integer;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "playing_status" text;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "playing_level" text;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "current_team_name" text;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "previous_teams" jsonb;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "experience_years" integer;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "achievements" text;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "aspirations" text;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "contact_prefs" jsonb;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "availability" text DEFAULT 'unavailable' NOT NULL;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "availability_visibility" text DEFAULT 'private' NOT NULL;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "guardian_name" text;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "guardian_email" text;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "guardian_token_hash" text;
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "guardian_confirmed_at" timestamp;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "players_public_code_unique" ON "players" ("public_code");
--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_availability_chk" CHECK ("availability" in ('looking','trials','transfer','higher_level','free_agent','academy','unavailable'));
--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_availability_vis_chk" CHECK ("availability_visibility" in ('public','verified','private'));
