CREATE TABLE "org_ticket_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"competition_season_id" uuid,
	"title" text NOT NULL,
	"venue" text NOT NULL,
	"starts_at" timestamp NOT NULL,
	"price_minor" integer NOT NULL,
	"currency" text DEFAULT 'ZMW' NOT NULL,
	"capacity" integer NOT NULL,
	"on_sale" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "org_ticket_events_price_chk" CHECK ("org_ticket_events"."price_minor" > 0),
	CONSTRAINT "org_ticket_events_capacity_chk" CHECK ("org_ticket_events"."capacity" between 1 and 200000)
);
--> statement-breakpoint
CREATE TABLE "org_ticket_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"quantity" integer NOT NULL,
	"amount_minor" integer NOT NULL,
	"currency" text NOT NULL,
	"payment_id" uuid,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "org_ticket_orders_qty_chk" CHECK ("org_ticket_orders"."quantity" between 1 and 10),
	CONSTRAINT "org_ticket_orders_status_chk" CHECK ("org_ticket_orders"."status" in ('pending','paid','refunded'))
);
--> statement-breakpoint
ALTER TABLE "tickets" ALTER COLUMN "order_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "tickets" ALTER COLUMN "club_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "tickets" ADD COLUMN "org_order_id" uuid;--> statement-breakpoint
ALTER TABLE "tickets" ADD COLUMN "org_event_id" uuid;--> statement-breakpoint
ALTER TABLE "tickets" ADD COLUMN "organization_id" uuid;--> statement-breakpoint
ALTER TABLE "org_ticket_events" ADD CONSTRAINT "org_ticket_events_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_ticket_events" ADD CONSTRAINT "org_ticket_events_competition_season_id_competition_seasons_id_fk" FOREIGN KEY ("competition_season_id") REFERENCES "public"."competition_seasons"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_ticket_orders" ADD CONSTRAINT "org_ticket_orders_event_id_org_ticket_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."org_ticket_events"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_ticket_orders" ADD CONSTRAINT "org_ticket_orders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_ticket_orders" ADD CONSTRAINT "org_ticket_orders_payment_id_billing_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."billing_payments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "org_ticket_events_org_idx" ON "org_ticket_events" USING btree ("organization_id","starts_at");--> statement-breakpoint
CREATE INDEX "org_ticket_events_edition_idx" ON "org_ticket_events" USING btree ("competition_season_id");--> statement-breakpoint
CREATE INDEX "org_ticket_orders_event_idx" ON "org_ticket_orders" USING btree ("event_id","status");--> statement-breakpoint
CREATE INDEX "org_ticket_orders_user_idx" ON "org_ticket_orders" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_org_order_id_org_ticket_orders_id_fk" FOREIGN KEY ("org_order_id") REFERENCES "public"."org_ticket_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_org_event_id_org_ticket_events_id_fk" FOREIGN KEY ("org_event_id") REFERENCES "public"."org_ticket_events"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_org_order_seq_uq" UNIQUE("org_order_id","seq");--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_owner_chk" CHECK (("tickets"."order_id" is not null and "tickets"."club_id" is not null) or ("tickets"."org_order_id" is not null and "tickets"."organization_id" is not null));