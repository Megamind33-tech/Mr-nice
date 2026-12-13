-- One payment, many receivers: a club pays a whole squad's bonuses in one checkout, and each player's share is
-- owed to that player on its own. Additive only.
CREATE TABLE IF NOT EXISTS "payment_splits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"payment_id" uuid NOT NULL REFERENCES "billing_payments"("id") ON DELETE restrict,
	"party_type" text NOT NULL,
	"party_id" uuid NOT NULL,
	"gross_minor" bigint NOT NULL,
	"amount_minor" bigint NOT NULL,
	"source_type" text,
	"source_id" uuid,
	"payout_id" uuid,
	"status" text DEFAULT 'held_by_provider' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "payment_splits_amount_chk" CHECK ("amount_minor" >= 0 AND "gross_minor" > 0),
	CONSTRAINT "payment_splits_status_chk" CHECK ("status" in ('held_by_provider','settled'))
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "payment_splits_payment_party_idx" ON "payment_splits" ("payment_id","party_type","party_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payment_splits_party_idx" ON "payment_splits" ("party_type","party_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payment_splits_payout_idx" ON "payment_splits" ("payout_id");--> statement-breakpoint
ALTER TABLE "payout_items" ADD COLUMN IF NOT EXISTS "split_id" uuid;
--> statement-breakpoint
-- A club approaching a free agent (a player with no club): no transfer fee, so no transfer offer. The player answers;
-- only an accepted approach puts them in the club's squad.
CREATE TABLE IF NOT EXISTS "player_approaches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL REFERENCES "players"("id") ON DELETE cascade,
	"club_id" uuid NOT NULL REFERENCES "clubs"("id") ON DELETE cascade,
	"kind" text NOT NULL,
	"message" text NOT NULL,
	"wage_minor" bigint,
	"currency" text,
	"status" text DEFAULT 'open' NOT NULL,
	"created_by" uuid REFERENCES "users"("id") ON DELETE set null,
	"answered_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "player_approaches_kind_chk" CHECK ("kind" in ('trial','contract','enquiry')),
	CONSTRAINT "player_approaches_status_chk" CHECK ("status" in ('open','accepted','declined','withdrawn','closed')),
	CONSTRAINT "player_approaches_wage_chk" CHECK ("wage_minor" is null or "wage_minor" > 0)
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "player_approaches_open_idx" ON "player_approaches" ("player_id","club_id") WHERE "status" = 'open';--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "player_approaches_club_idx" ON "player_approaches" ("club_id","created_at");
