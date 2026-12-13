CREATE TABLE "payout_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"party_type" text NOT NULL,
	"party_id" uuid NOT NULL,
	"currency" text NOT NULL,
	"method" text NOT NULL,
	"network" text,
	"account_number" text NOT NULL,
	"account_name" text NOT NULL,
	"bank_code" text,
	"country" text,
	"auto_payout" boolean DEFAULT false NOT NULL,
	"auto_minimum_minor" bigint DEFAULT 0 NOT NULL,
	"usable_from" timestamp NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "payout_accounts_party_chk" CHECK ("payout_accounts"."party_type" in ('club','player','seller','organization')),
	CONSTRAINT "payout_accounts_method_chk" CHECK ("payout_accounts"."method" in ('mobile_money','bank'))
);
--> statement-breakpoint
CREATE TABLE "payout_items" (
	"payout_id" uuid NOT NULL,
	"payment_id" uuid NOT NULL,
	"amount_minor" bigint NOT NULL,
	CONSTRAINT "payout_items_payout_id_payment_id_pk" PRIMARY KEY("payout_id","payment_id")
);
--> statement-breakpoint
CREATE TABLE "payouts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"party_type" text NOT NULL,
	"party_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"method" text NOT NULL,
	"network" text,
	"account_number" text NOT NULL,
	"account_name" text NOT NULL,
	"bank_code" text,
	"provider" text NOT NULL,
	"provider_mode" text,
	"currency" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"fee_minor" bigint,
	"status" text NOT NULL,
	"approval_reason" text,
	"reference" text NOT NULL,
	"provider_ref" text,
	"failure_reason" text,
	"auto" boolean DEFAULT false NOT NULL,
	"requested_by" uuid,
	"approved_by" uuid,
	"checks" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"sent_at" timestamp,
	"completed_at" timestamp,
	CONSTRAINT "payouts_reference_unique" UNIQUE("reference"),
	CONSTRAINT "payouts_status_chk" CHECK ("payouts"."status" in ('awaiting_approval','queued','processing','succeeded','failed','cancelled')),
	CONSTRAINT "payouts_amount_chk" CHECK ("payouts"."amount_minor" > 0)
);
--> statement-breakpoint
ALTER TABLE "billing_payments" ADD COLUMN "payout_id" uuid;--> statement-breakpoint
ALTER TABLE "payout_accounts" ADD CONSTRAINT "payout_accounts_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payout_items" ADD CONSTRAINT "payout_items_payout_id_payouts_id_fk" FOREIGN KEY ("payout_id") REFERENCES "public"."payouts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payout_items" ADD CONSTRAINT "payout_items_payment_id_billing_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."billing_payments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_account_id_payout_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."payout_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_requested_by_users_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payouts" ADD CONSTRAINT "payouts_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "payout_accounts_party_idx" ON "payout_accounts" USING btree ("party_type","party_id","currency");--> statement-breakpoint
CREATE INDEX "payouts_party_idx" ON "payouts" USING btree ("party_type","party_id","created_at");--> statement-breakpoint
CREATE INDEX "payouts_status_idx" ON "payouts" USING btree ("status");