-- The Stand: club membership with permanent member numbers, a founders' wall and members' votes. Additive.
ALTER TABLE "billing_payments" DROP CONSTRAINT "billing_payments_purpose_chk";--> statement-breakpoint
ALTER TABLE "billing_payments" ADD CONSTRAINT "billing_payments_purpose_chk" CHECK ("billing_payments"."purpose" in ('subscription','team_registration','tournament_registration','ticket','merchandise','equipment','sponsorship','donation','platform_service','marketplace','experience','access_fund','media','commission','player_bonus','wallet_topup','membership'));--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "club_stand_settings" (
	"club_id" uuid PRIMARY KEY NOT NULL REFERENCES "clubs"("id") ON DELETE cascade,
	"open" boolean DEFAULT true NOT NULL,
	"fee_minor" integer,
	"founder_limit" integer DEFAULT 100 NOT NULL,
	"perks" text,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "club_stand_settings_fee_chk" CHECK ("fee_minor" is null or "fee_minor" > 0),
	CONSTRAINT "club_stand_settings_founders_chk" CHECK ("founder_limit" between 0 and 100000)
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "club_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"club_id" uuid NOT NULL REFERENCES "clubs"("id") ON DELETE cascade,
	"user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
	"member_no" integer,
	"status" text DEFAULT 'pending' NOT NULL,
	"on_wall" boolean DEFAULT true NOT NULL,
	"paid_until" timestamp,
	"last_payment_id" uuid REFERENCES "billing_payments"("id") ON DELETE set null,
	"joined_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "club_members_status_chk" CHECK ("status" in ('pending','active','left'))
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "club_members_user_idx" ON "club_members" ("club_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "club_members_no_idx" ON "club_members" ("club_id","member_no") WHERE "member_no" is not null;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "club_polls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"club_id" uuid NOT NULL REFERENCES "clubs"("id") ON DELETE cascade,
	"question" text NOT NULL,
	"details" text,
	"binding" boolean DEFAULT true NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"closes_at" timestamp NOT NULL,
	"created_by" uuid REFERENCES "users"("id") ON DELETE set null,
	"closed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "club_polls_status_chk" CHECK ("status" in ('open','closed'))
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "club_polls_club_idx" ON "club_polls" ("club_id","created_at");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "club_poll_options" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"poll_id" uuid NOT NULL REFERENCES "club_polls"("id") ON DELETE cascade,
	"label" text NOT NULL,
	"position" integer NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "club_poll_votes" (
	"poll_id" uuid NOT NULL REFERENCES "club_polls"("id") ON DELETE cascade,
	"user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
	"option_id" uuid NOT NULL REFERENCES "club_poll_options"("id") ON DELETE cascade,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "club_poll_votes_pk" PRIMARY KEY ("poll_id","user_id")
);
