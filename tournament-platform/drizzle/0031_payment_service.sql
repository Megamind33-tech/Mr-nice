CREATE TABLE "payment_providers" (
	"id" text PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"mode" text DEFAULT 'sandbox' NOT NULL,
	"currencies" text[] DEFAULT '{}'::text[] NOT NULL,
	"countries" text[] DEFAULT '{}'::text[] NOT NULL,
	"methods" text[] DEFAULT '{}'::text[] NOT NULL,
	"credentials_enc" text,
	"credentials_hint" text,
	"check_status" text DEFAULT 'unverified' NOT NULL,
	"check_message" text,
	"checked_at" timestamp,
	"updated_by" uuid,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "payment_providers_mode_chk" CHECK ("payment_providers"."mode" in ('sandbox','live')),
	CONSTRAINT "payment_providers_check_chk" CHECK ("payment_providers"."check_status" in ('unverified','verified','failed'))
);
--> statement-breakpoint
ALTER TABLE "billing_payments" DROP CONSTRAINT "billing_payments_status_chk";--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN "reference" text;--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN "purpose" text DEFAULT 'subscription' NOT NULL;--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN "owner_type" text;--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN "owner_id" uuid;--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN "beneficiary_type" text DEFAULT 'gsn' NOT NULL;--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN "beneficiary_id" uuid;--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN "source_type" text;--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN "source_id" uuid;--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN "provider_fee_minor" integer;--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN "commission_minor" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN "commission_bp" integer;--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN "beneficiary_minor" integer;--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN "payout_status" text DEFAULT 'not_applicable' NOT NULL;--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN "method" text;--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN "provider_mode" text;--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN "last_checked_at" timestamp;--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN "checks" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
UPDATE "billing_payments" SET "reference" = 'GSN-' || upper(substr(replace("id"::text, '-', ''), 1, 12)),
  "provider_mode" = CASE WHEN "provider" = 'test' THEN 'test' END;--> statement-breakpoint
UPDATE "billing_payments" p SET "source_type" = 'subscription', "source_id" = s."id", "owner_type" = s."subject_type", "owner_id" = s."subject_id"
FROM "billing_subscriptions" s WHERE s."id" = p."subscription_id";--> statement-breakpoint
ALTER TABLE "payment_providers" ADD CONSTRAINT "payment_providers_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "billing_payments_status_idx" ON "billing_payments" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "billing_payments_source_idx" ON "billing_payments" USING btree ("source_type","source_id");--> statement-breakpoint
ALTER TABLE "billing_payments" ADD CONSTRAINT "billing_payments_reference_unique" UNIQUE("reference");--> statement-breakpoint
ALTER TABLE "billing_payments" ADD CONSTRAINT "billing_payments_purpose_chk" CHECK ("billing_payments"."purpose" in ('subscription','team_registration','tournament_registration','ticket','merchandise','equipment','sponsorship','donation','platform_service','marketplace'));--> statement-breakpoint
ALTER TABLE "billing_payments" ADD CONSTRAINT "billing_payments_payout_chk" CHECK ("billing_payments"."payout_status" in ('not_applicable','pending','held_by_provider','settled'));--> statement-breakpoint
ALTER TABLE "billing_payments" ADD CONSTRAINT "billing_payments_split_chk" CHECK ("billing_payments"."commission_minor" >= 0 and ("billing_payments"."provider_fee_minor" is null or "billing_payments"."provider_fee_minor" >= 0));--> statement-breakpoint
ALTER TABLE "billing_payments" ADD CONSTRAINT "billing_payments_status_chk" CHECK ("billing_payments"."status" in ('initiated','succeeded','failed','refunded','partially_refunded','abandoned'));