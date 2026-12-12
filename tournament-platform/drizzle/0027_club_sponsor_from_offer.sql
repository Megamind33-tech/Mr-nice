ALTER TABLE "sponsors" ADD COLUMN "brand_id" uuid;--> statement-breakpoint
ALTER TABLE "sponsors" ADD COLUMN "offer_id" uuid;--> statement-breakpoint
ALTER TABLE "sponsors" ADD CONSTRAINT "sponsors_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sponsors" ADD CONSTRAINT "sponsors_offer_id_sponsorship_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."sponsorship_offers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sponsors" ADD CONSTRAINT "sponsors_offer_id_unique" UNIQUE("offer_id");