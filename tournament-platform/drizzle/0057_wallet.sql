-- GSN Wallet and the Grand (G). Fans top up once through a provider; spending inside GSN then costs no provider fee.
-- Every top-up is a lot that remembers the currency, the provider and the money behind it. Additive only.
CREATE TABLE IF NOT EXISTS "wallet_rates" (
	"currency" text PRIMARY KEY NOT NULL,
	"minor_per_grand" integer NOT NULL,
	"updated_by" uuid REFERENCES "users"("id") ON DELETE set null,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "wallet_rates_rate_chk" CHECK ("minor_per_grand" > 0)
);--> statement-breakpoint
INSERT INTO "wallet_rates" ("currency","minor_per_grand") VALUES ('USD', 10) ON CONFLICT DO NOTHING;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "wallet_lots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE restrict,
	"currency" text NOT NULL,
	"provider" text NOT NULL,
	"provider_mode" text,
	"value_minor" bigint NOT NULL,
	"remaining_minor" bigint NOT NULL,
	"origin" text NOT NULL,
	"payment_id" uuid REFERENCES "billing_payments"("id") ON DELETE restrict,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "wallet_lots_amount_chk" CHECK ("remaining_minor" >= 0 AND "remaining_minor" <= "value_minor"),
	CONSTRAINT "wallet_lots_origin_chk" CHECK ("origin" in ('topup','refund'))
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "wallet_lots_user_idx" ON "wallet_lots" ("user_id","currency","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "wallet_lots_topup_idx" ON "wallet_lots" ("payment_id") WHERE "origin" = 'topup';--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "wallet_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE restrict,
	"lot_id" uuid NOT NULL REFERENCES "wallet_lots"("id") ON DELETE restrict,
	"payment_id" uuid REFERENCES "billing_payments"("id") ON DELETE restrict,
	"kind" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"currency" text NOT NULL,
	"memo" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "wallet_entries_kind_chk" CHECK ("kind" in ('topup','spend','refund','topup_refund'))
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "wallet_entries_user_idx" ON "wallet_entries" ("user_id","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "wallet_entries_payment_idx" ON "wallet_entries" ("payment_id");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "wallet_settings" (
	"user_id" uuid PRIMARY KEY NOT NULL REFERENCES "users"("id") ON DELETE cascade,
	"monthly_limit_minor" bigint,
	"currency" text,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "wallet_settings_limit_chk" CHECK ("monthly_limit_minor" is null or "monthly_limit_minor" > 0)
);--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN IF NOT EXISTS "funding_provider" text;--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN IF NOT EXISTS "funding_mode" text;--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN IF NOT EXISTS "wallet_discount_minor" bigint;--> statement-breakpoint
ALTER TABLE "billing_payments" DROP CONSTRAINT "billing_payments_purpose_chk";--> statement-breakpoint
ALTER TABLE "billing_payments" ADD CONSTRAINT "billing_payments_purpose_chk" CHECK ("billing_payments"."purpose" in ('subscription','team_registration','tournament_registration','ticket','merchandise','equipment','sponsorship','donation','platform_service','marketplace','experience','access_fund','media','commission','player_bonus','wallet_topup'));
