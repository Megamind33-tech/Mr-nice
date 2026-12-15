CREATE TABLE IF NOT EXISTS "team_verification_requests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "club_id" uuid NOT NULL REFERENCES "clubs"("id") ON DELETE cascade,
  "requested_by" uuid REFERENCES "users"("id") ON DELETE set null,
  "note" text NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "decided_by" uuid REFERENCES "users"("id") ON DELETE set null,
  "decided_at" timestamp,
  "decision_note" text,
  "created_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "team_verification_status_chk" CHECK ("status" in ('pending','approved','declined'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "team_verification_one_pending_idx" ON "team_verification_requests" ("club_id") WHERE "status" = 'pending';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "recruitment_blocks" (
  "player_id" uuid NOT NULL REFERENCES "players"("id") ON DELETE cascade,
  "club_id" uuid NOT NULL REFERENCES "clubs"("id") ON DELETE cascade,
  "by_side" text NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "recruitment_blocks_pk" PRIMARY KEY ("player_id","club_id","by_side"),
  CONSTRAINT "recruitment_blocks_side_chk" CHECK ("by_side" in ('player','club'))
);
