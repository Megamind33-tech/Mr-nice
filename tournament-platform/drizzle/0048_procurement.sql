CREATE TABLE "po_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"po_id" uuid NOT NULL,
	"actor_id" uuid,
	"kind" text NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "po_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"po_id" uuid NOT NULL,
	"description" text NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"unit_minor" bigint NOT NULL,
	CONSTRAINT "po_lines_qty_chk" CHECK ("po_lines"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "purchase_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"quote_request_id" uuid NOT NULL,
	"need_id" uuid NOT NULL,
	"club_id" uuid NOT NULL,
	"supplier_id" uuid NOT NULL,
	"listing_kind" text,
	"title" text NOT NULL,
	"currency" text NOT NULL,
	"total_minor" bigint NOT NULL,
	"status" text DEFAULT 'issued' NOT NULL,
	"paid_outside" boolean DEFAULT false NOT NULL,
	"dispatched_at" timestamp,
	"delivered_at" timestamp,
	"received_at" timestamp,
	"rating" integer,
	"rating_note" text,
	"rated_at" timestamp,
	"agreement_id" uuid,
	"created_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "purchase_orders_status_chk" CHECK ("purchase_orders"."status" in ('issued','dispatched','delivered','received','disputed','cancelled')),
	CONSTRAINT "purchase_orders_total_chk" CHECK ("purchase_orders"."total_minor" > 0),
	CONSTRAINT "purchase_orders_rating_chk" CHECK ("purchase_orders"."rating" is null or "purchase_orders"."rating" between 1 and 5)
);
--> statement-breakpoint
ALTER TABLE "po_events" ADD CONSTRAINT "po_events_po_id_purchase_orders_id_fk" FOREIGN KEY ("po_id") REFERENCES "public"."purchase_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "po_events" ADD CONSTRAINT "po_events_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "po_lines" ADD CONSTRAINT "po_lines_po_id_purchase_orders_id_fk" FOREIGN KEY ("po_id") REFERENCES "public"."purchase_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_quote_request_id_quote_requests_id_fk" FOREIGN KEY ("quote_request_id") REFERENCES "public"."quote_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_need_id_club_needs_id_fk" FOREIGN KEY ("need_id") REFERENCES "public"."club_needs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_supplier_id_users_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_agreement_id_agreements_id_fk" FOREIGN KEY ("agreement_id") REFERENCES "public"."agreements"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "po_events_po_idx" ON "po_events" USING btree ("po_id","created_at");--> statement-breakpoint
CREATE INDEX "po_lines_po_idx" ON "po_lines" USING btree ("po_id");--> statement-breakpoint
CREATE UNIQUE INDEX "purchase_orders_quote_uq" ON "purchase_orders" USING btree ("quote_request_id");--> statement-breakpoint
CREATE INDEX "purchase_orders_club_idx" ON "purchase_orders" USING btree ("club_id","created_at");--> statement-breakpoint
CREATE INDEX "purchase_orders_supplier_idx" ON "purchase_orders" USING btree ("supplier_id","created_at");--> statement-breakpoint
-- Quotes accepted before purchase orders existed become orders, so nothing accepted is lost.
INSERT INTO "purchase_orders" ("quote_request_id","need_id","club_id","supplier_id","listing_kind","title","currency","total_minor","created_by","created_at")
SELECT q.id, q.need_id, n.club_id, q.supplier_id, l.kind, n.title, coalesce(q.currency, n.currency), q.price_minor, q.requested_by, coalesce(q.decided_at, now())
FROM "quote_requests" q JOIN "club_needs" n ON n.id = q.need_id LEFT JOIN "market_listings" l ON l.id = q.listing_id
WHERE q.status = 'accepted' AND q.price_minor > 0 ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "po_lines" ("po_id","description","quantity","unit_minor") SELECT p.id, p.title, 1, p.total_minor FROM "purchase_orders" p WHERE NOT EXISTS (SELECT 1 FROM "po_lines" x WHERE x.po_id = p.id);
