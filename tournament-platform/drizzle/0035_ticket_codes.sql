CREATE TABLE "tickets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"event_id" uuid,
	"club_id" uuid NOT NULL,
	"seq" integer NOT NULL,
	"code" text NOT NULL,
	"status" text DEFAULT 'valid' NOT NULL,
	"used_at" timestamp,
	"used_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "tickets_code_unique" UNIQUE("code"),
	CONSTRAINT "tickets_order_seq_uq" UNIQUE("order_id","seq"),
	CONSTRAINT "tickets_status_chk" CHECK ("tickets"."status" in ('valid','used','void'))
);
--> statement-breakpoint
ALTER TABLE "club_staff" DROP CONSTRAINT "club_staff_role_chk";--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_event_id_ticket_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."ticket_events"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_used_by_users_id_fk" FOREIGN KEY ("used_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tickets_event_idx" ON "tickets" USING btree ("event_id");--> statement-breakpoint
ALTER TABLE "club_staff" ADD CONSTRAINT "club_staff_role_chk" CHECK ("club_staff"."role" in ('admin','secretary','coach','team_manager','media','finance','gate'));--> statement-breakpoint
-- Player Pro monthly in Zambia: K45 -> K60 (owner's decision). The old price is retired, not edited, so past
-- payments and receipts keep pointing at what was charged. Quarter and year prices are unchanged.
UPDATE "billing_prices" SET "active" = false
 WHERE "plan_id" = (SELECT id FROM "billing_plans" WHERE code = 'player_pro') AND "interval" = 'month' AND "currency" = 'ZMW' AND "country" = 'ZM' AND "amount_minor" = 4500 AND "active";--> statement-breakpoint
INSERT INTO "billing_prices" ("plan_id","interval","currency","country","amount_minor")
 SELECT p.id, 'month', 'ZMW', 'ZM', 6000 FROM "billing_plans" p
 WHERE p.code = 'player_pro' AND NOT EXISTS (SELECT 1 FROM "billing_prices" x WHERE x.plan_id = p.id AND x.interval = 'month' AND x.currency = 'ZMW' AND x.country = 'ZM' AND x.active);
