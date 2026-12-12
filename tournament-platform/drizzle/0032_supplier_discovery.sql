CREATE TABLE "club_needs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"club_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"detail" text NOT NULL,
	"budget_minor" bigint,
	"currency" text NOT NULL,
	"needed_by" date,
	"city" text,
	"country" text,
	"status" text DEFAULT 'open' NOT NULL,
	"created_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "club_needs_status_chk" CHECK ("club_needs"."status" in ('open','filled','closed')),
	CONSTRAINT "club_needs_budget_chk" CHECK ("club_needs"."budget_minor" is null or "club_needs"."budget_minor" > 0)
);
--> statement-breakpoint
CREATE TABLE "quote_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"need_id" uuid NOT NULL,
	"supplier_id" uuid NOT NULL,
	"listing_id" uuid,
	"message" text,
	"status" text DEFAULT 'sent' NOT NULL,
	"price_minor" bigint,
	"currency" text,
	"note" text,
	"valid_until" date,
	"requested_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"responded_at" timestamp,
	"decided_at" timestamp,
	CONSTRAINT "quote_requests_status_chk" CHECK ("quote_requests"."status" in ('sent','quoted','declined','accepted','rejected','withdrawn')),
	CONSTRAINT "quote_requests_price_chk" CHECK (("quote_requests"."status" in ('quoted','accepted','rejected') and "quote_requests"."price_minor" > 0) or ("quote_requests"."status" not in ('quoted','accepted','rejected')))
);
--> statement-breakpoint
ALTER TABLE "market_listings" ADD COLUMN "club_discount_pct" integer;--> statement-breakpoint
ALTER TABLE "club_needs" ADD CONSTRAINT "club_needs_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_needs" ADD CONSTRAINT "club_needs_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_requests" ADD CONSTRAINT "quote_requests_need_id_club_needs_id_fk" FOREIGN KEY ("need_id") REFERENCES "public"."club_needs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_requests" ADD CONSTRAINT "quote_requests_supplier_id_users_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_requests" ADD CONSTRAINT "quote_requests_listing_id_market_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."market_listings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_requests" ADD CONSTRAINT "quote_requests_requested_by_users_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "club_needs_club_idx" ON "club_needs" USING btree ("club_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "quote_requests_need_supplier_uq" ON "quote_requests" USING btree ("need_id","supplier_id");--> statement-breakpoint
CREATE INDEX "quote_requests_supplier_idx" ON "quote_requests" USING btree ("supplier_id","status");--> statement-breakpoint
ALTER TABLE "market_listings" ADD CONSTRAINT "market_listings_discount_chk" CHECK ("market_listings"."club_discount_pct" is null or "market_listings"."club_discount_pct" between 1 and 50);