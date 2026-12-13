CREATE TABLE "sponsorship_commitments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"brand_id" uuid NOT NULL,
	"title" text NOT NULL,
	"brief" text NOT NULL,
	"contribution_kind" text DEFAULT 'cash' NOT NULL,
	"currency" text NOT NULL,
	"total_minor" bigint NOT NULL,
	"fee_bp_shown" integer,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"created_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "sponsorship_commitments_total_chk" CHECK ("sponsorship_commitments"."total_minor" > 0)
);
--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD COLUMN "contribution_kind" text DEFAULT 'cash' NOT NULL;--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD COLUMN "delivery_status" text;--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD COLUMN "delivered_at" timestamp;--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD COLUMN "confirmed_at" timestamp;--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD COLUMN "commitment_id" uuid;--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD COLUMN "renews_offer_id" uuid;--> statement-breakpoint
ALTER TABLE "sponsorship_commitments" ADD CONSTRAINT "sponsorship_commitments_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sponsorship_commitments" ADD CONSTRAINT "sponsorship_commitments_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sponsorship_offers_commitment_idx" ON "sponsorship_offers" USING btree ("commitment_id");