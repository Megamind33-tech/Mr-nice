ALTER TABLE "players" ADD COLUMN IF NOT EXISTS "referred_by" uuid REFERENCES "players"("id") ON DELETE set null;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "player_connections" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "from_player_id" uuid NOT NULL REFERENCES "players"("id") ON DELETE cascade,
  "to_player_id" uuid NOT NULL REFERENCES "players"("id") ON DELETE cascade,
  "status" text DEFAULT 'requested' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "answered_at" timestamp,
  CONSTRAINT "player_connections_status_chk" CHECK ("status" in ('requested','accepted','declined')),
  CONSTRAINT "player_connections_self_chk" CHECK ("from_player_id" <> "to_player_id")
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "player_connections_pair_uq" ON "player_connections" (least("from_player_id","to_player_id"), greatest("from_player_id","to_player_id"));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "player_connections_to_idx" ON "player_connections" ("to_player_id","status");
