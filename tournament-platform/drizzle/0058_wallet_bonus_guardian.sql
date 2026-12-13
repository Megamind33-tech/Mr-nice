-- Bonus Grands on large bundles (GSN's own marketing cost) and top-ups a parent or guardian pays for a child. Additive.
ALTER TABLE "wallet_lots" DROP CONSTRAINT "wallet_lots_origin_chk";--> statement-breakpoint
ALTER TABLE "wallet_lots" ADD CONSTRAINT "wallet_lots_origin_chk" CHECK ("origin" in ('topup','refund','bonus'));--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "wallet_lots_bonus_idx" ON "wallet_lots" ("payment_id") WHERE "origin" = 'bonus';--> statement-breakpoint
ALTER TABLE "wallet_entries" DROP CONSTRAINT "wallet_entries_kind_chk";--> statement-breakpoint
ALTER TABLE "wallet_entries" ADD CONSTRAINT "wallet_entries_kind_chk" CHECK ("kind" in ('topup','spend','refund','topup_refund','bonus','bonus_reversed'));--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "wallet_topup_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"child_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
	"grands" integer NOT NULL,
	"currency" text NOT NULL,
	"note" text,
	"token_hash" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"guardian_user_id" uuid REFERENCES "users"("id") ON DELETE set null,
	"payment_id" uuid REFERENCES "billing_payments"("id") ON DELETE set null,
	"expires_at" timestamp NOT NULL,
	"answered_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "wallet_topup_requests_status_chk" CHECK ("status" in ('open','paid','declined','cancelled')),
	CONSTRAINT "wallet_topup_requests_grands_chk" CHECK ("grands" > 0)
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "wallet_topup_requests_token_idx" ON "wallet_topup_requests" ("token_hash");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "wallet_topup_requests_child_idx" ON "wallet_topup_requests" ("child_user_id","created_at");
