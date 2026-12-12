CREATE TABLE "experience_bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offer_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"fan_user_id" uuid NOT NULL,
	"status" text DEFAULT 'requested' NOT NULL,
	"preferred_at" timestamp,
	"agreed_at" timestamp,
	"message" text,
	"delivery" text,
	"player_note" text,
	"price_minor" integer NOT NULL,
	"currency" text NOT NULL,
	"payment_id" uuid,
	"responded_at" timestamp,
	"completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "experience_bookings_status_chk" CHECK ("experience_bookings"."status" in ('requested','accepted','declined','cancelled','paid','completed'))
);
--> statement-breakpoint
CREATE TABLE "experience_offers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"price_minor" integer NOT NULL,
	"currency" text NOT NULL,
	"duration_minutes" integer,
	"place" text,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "experience_offers_kind_chk" CHECK ("experience_offers"."kind" in ('meet_greet','coaching','signed_item')),
	CONSTRAINT "experience_offers_price_chk" CHECK ("experience_offers"."price_minor" > 0)
);
--> statement-breakpoint
ALTER TABLE "billing_payments" DROP CONSTRAINT "billing_payments_purpose_chk";--> statement-breakpoint
ALTER TABLE "fee_rules" DROP CONSTRAINT "fee_rules_kind_chk";--> statement-breakpoint
ALTER TABLE "experience_bookings" ADD CONSTRAINT "experience_bookings_offer_id_experience_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."experience_offers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "experience_bookings" ADD CONSTRAINT "experience_bookings_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "experience_bookings" ADD CONSTRAINT "experience_bookings_fan_user_id_users_id_fk" FOREIGN KEY ("fan_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "experience_bookings" ADD CONSTRAINT "experience_bookings_payment_id_billing_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."billing_payments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "experience_offers" ADD CONSTRAINT "experience_offers_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "experience_bookings_player_idx" ON "experience_bookings" USING btree ("player_id","status");--> statement-breakpoint
CREATE INDEX "experience_bookings_fan_idx" ON "experience_bookings" USING btree ("fan_user_id");--> statement-breakpoint
CREATE INDEX "experience_offers_player_idx" ON "experience_offers" USING btree ("player_id");--> statement-breakpoint
ALTER TABLE "billing_payments" ADD CONSTRAINT "billing_payments_purpose_chk" CHECK ("billing_payments"."purpose" in ('subscription','team_registration','tournament_registration','ticket','merchandise','equipment','sponsorship','donation','platform_service','marketplace','experience'));--> statement-breakpoint
ALTER TABLE "fee_rules" ADD CONSTRAINT "fee_rules_kind_chk" CHECK ("fee_rules"."kind" in ('sponsorship','equipment','services','tickets','advertising','experiences'));--> statement-breakpoint
-- 80/20: GSN keeps 20% of a player experience, the player gets 80% (less the provider fee). Admins change it in /admin/payments.
INSERT INTO "fee_rules" ("kind", "basis_points") SELECT 'experiences', 2000 WHERE NOT EXISTS (SELECT 1 FROM "fee_rules" WHERE "kind" = 'experiences');
