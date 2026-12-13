CREATE TABLE "agreement_acceptances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agreement_id" uuid NOT NULL,
	"party_type" text NOT NULL,
	"party_id" uuid,
	"user_id" uuid,
	"signer_name" text NOT NULL,
	"terms_hash" text NOT NULL,
	"ip" text,
	"user_agent" text,
	"accepted_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agreement_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "agreements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"template_id" uuid,
	"title" text NOT NULL,
	"party_a_type" text NOT NULL,
	"party_a_id" uuid,
	"party_b_type" text NOT NULL,
	"party_b_id" uuid,
	"value_minor" bigint,
	"currency" text,
	"starts_on" date,
	"ends_on" date,
	"terms" text NOT NULL,
	"terms_hash" text NOT NULL,
	"source_type" text,
	"source_id" uuid,
	"status" text DEFAULT 'sent' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "agreements_status_chk" CHECK ("agreements"."status" in ('sent','accepted','declined','withdrawn'))
);
--> statement-breakpoint
CREATE TABLE "partnership_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"brand_id" uuid NOT NULL,
	"tier_id" uuid NOT NULL,
	"cash_minor" bigint DEFAULT 0 NOT NULL,
	"product_minor" bigint DEFAULT 0 NOT NULL,
	"discount_pct" integer DEFAULT 0 NOT NULL,
	"currency" text NOT NULL,
	"note" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"decision_note" text,
	"agreement_id" uuid,
	"requested_by" uuid,
	"decided_by" uuid,
	"decided_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "partnership_applications_status_chk" CHECK ("partnership_applications"."status" in ('pending','approved','active','rejected','withdrawn'))
);
--> statement-breakpoint
CREATE TABLE "partnership_tiers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"currency" text DEFAULT 'ZMW' NOT NULL,
	"min_cash_minor" bigint,
	"min_product_minor" bigint,
	"min_discount_pct" integer,
	"rule" text DEFAULT 'any' NOT NULL,
	"term_months" integer DEFAULT 12 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "partnership_tiers_rule_chk" CHECK ("partnership_tiers"."rule" in ('any','all'))
);
--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "category" text;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "registration_no" text;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "verify_status" text DEFAULT 'unverified' NOT NULL;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "verify_note" text;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "verify_requested_at" timestamp;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "verified_at" timestamp;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "verified_by" uuid;--> statement-breakpoint
ALTER TABLE "agreement_acceptances" ADD CONSTRAINT "agreement_acceptances_agreement_id_agreements_id_fk" FOREIGN KEY ("agreement_id") REFERENCES "public"."agreements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agreement_acceptances" ADD CONSTRAINT "agreement_acceptances_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agreement_templates" ADD CONSTRAINT "agreement_templates_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agreements" ADD CONSTRAINT "agreements_template_id_agreement_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."agreement_templates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partnership_applications" ADD CONSTRAINT "partnership_applications_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partnership_applications" ADD CONSTRAINT "partnership_applications_tier_id_partnership_tiers_id_fk" FOREIGN KEY ("tier_id") REFERENCES "public"."partnership_tiers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partnership_applications" ADD CONSTRAINT "partnership_applications_requested_by_users_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partnership_applications" ADD CONSTRAINT "partnership_applications_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "partnership_tiers" ADD CONSTRAINT "partnership_tiers_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "agreement_acceptances_party_idx" ON "agreement_acceptances" USING btree ("agreement_id","party_type");--> statement-breakpoint
CREATE INDEX "partnership_applications_brand_idx" ON "partnership_applications" USING btree ("brand_id","status");--> statement-breakpoint
ALTER TABLE "brands" ADD CONSTRAINT "brands_verified_by_users_id_fk" FOREIGN KEY ("verified_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brands" ADD CONSTRAINT "brands_verify_status_chk" CHECK ("brands"."verify_status" in ('unverified','pending','verified','rejected'));--> statement-breakpoint
UPDATE "brands" SET "category" = CASE "industry"
  WHEN 'Sportswear' THEN 'sportswear' WHEN 'Drinks' THEN 'food' WHEN 'Food' THEN 'food' WHEN 'Telecoms' THEN 'technology'
  WHEN 'Banking and finance' THEN 'finance' WHEN 'Cars and transport' THEN 'transport' WHEN 'Health' THEN 'medical'
  WHEN 'Retail' THEN 'merchandise' WHEN 'Media' THEN 'media' ELSE 'other' END WHERE "category" IS NULL;
--> statement-breakpoint
INSERT INTO "agreement_templates" ("kind", "title", "body") VALUES ('partner', 'GSN partnership agreement',
'GSN PARTNERSHIP AGREEMENT

Between Global Sports Network ("GSN") and {{business}} (registration {{registration_no}}) ("the Partner").

1. Status. The Partner holds the status "{{tier}}" in the category {{category}} from {{starts_on}} to {{ends_on}}.

2. Commitments. The Partner commits to the following for the term:
   - Cash contribution to the GSN sponsorship programme: {{cash}}
   - Products supplied to sporting beneficiaries, at agreed value: {{products}}
   - Discount for GSN clubs, academies and players on its listed products and services: {{discount}}

3. Money. Cash commitments are paid through GSN''s payment system. No commitment counts as received until the payment provider confirms it. Any GSN programme administration allocation is shown separately on each payment and follows the rates published at the time of payment.

4. Purchases. Purchases by clubs from the Partner are separate from sponsorship and are never counted as sponsorship contributions.

5. Exclusivity. None, unless a separate written agreement states its scope, duration and quality requirements.

6. Renewal and termination. The status ends on {{ends_on}} unless renewed. Either party may end it with 30 days'' written notice. GSN may suspend the status if commitments are not met or the Partner''s verification lapses.

Notes: {{note}}');
