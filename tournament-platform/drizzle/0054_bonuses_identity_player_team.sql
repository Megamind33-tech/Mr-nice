CREATE TABLE "player_bonuses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"club_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"amount_minor" bigint NOT NULL,
	"currency" text NOT NULL,
	"reason" text NOT NULL,
	"match_id" uuid,
	"status" text DEFAULT 'awaiting_payment' NOT NULL,
	"payment_id" uuid,
	"created_by" uuid,
	"paid_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "player_bonuses_amount_chk" CHECK ("player_bonuses"."amount_minor" > 0),
	CONSTRAINT "player_bonuses_status_chk" CHECK ("player_bonuses"."status" in ('awaiting_payment','paid','cancelled'))
);
--> statement-breakpoint
CREATE TABLE "player_team_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"user_id" uuid,
	"professional_id" uuid,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"role" text NOT NULL,
	"relation" text NOT NULL,
	"can_channel" boolean DEFAULT false NOT NULL,
	"can_money" boolean DEFAULT false NOT NULL,
	"note" text,
	"token_hash" text,
	"status" text DEFAULT 'invited' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"answered_at" timestamp,
	"ended_at" timestamp,
	CONSTRAINT "player_team_relation_chk" CHECK ("player_team_members"."relation" in ('relative','hired')),
	CONSTRAINT "player_team_status_chk" CHECK ("player_team_members"."status" in ('invited','active','declined','ended'))
);
--> statement-breakpoint
CREATE TABLE "professionals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"role" text NOT NULL,
	"headline" text NOT NULL,
	"about" text,
	"qualifications" text,
	"country" text,
	"city" text,
	"rate_minor" bigint,
	"currency" text,
	"rate_unit" text,
	"available" boolean DEFAULT true NOT NULL,
	"verified" boolean DEFAULT false NOT NULL,
	"hidden" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "professionals_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
ALTER TABLE "billing_payments" DROP CONSTRAINT "billing_payments_purpose_chk";--> statement-breakpoint
ALTER TABLE "players" ALTER COLUMN "club_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "id_hash" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "id_last4" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "id_country" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "id_type" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "added_by_agency_id" uuid;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "invite_email" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "invited_at" timestamp;--> statement-breakpoint
ALTER TABLE "player_bonuses" ADD CONSTRAINT "player_bonuses_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_bonuses" ADD CONSTRAINT "player_bonuses_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_bonuses" ADD CONSTRAINT "player_bonuses_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_bonuses" ADD CONSTRAINT "player_bonuses_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_team_members" ADD CONSTRAINT "player_team_members_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_team_members" ADD CONSTRAINT "player_team_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_team_members" ADD CONSTRAINT "player_team_members_professional_id_professionals_id_fk" FOREIGN KEY ("professional_id") REFERENCES "public"."professionals"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "professionals" ADD CONSTRAINT "professionals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "player_bonuses_club_idx" ON "player_bonuses" USING btree ("club_id","created_at");--> statement-breakpoint
CREATE INDEX "player_bonuses_player_idx" ON "player_bonuses" USING btree ("player_id");--> statement-breakpoint
CREATE INDEX "player_team_player_idx" ON "player_team_members" USING btree ("player_id","status");--> statement-breakpoint
CREATE INDEX "player_team_user_idx" ON "player_team_members" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "player_team_one_open_idx" ON "player_team_members" USING btree ("player_id","email","role") WHERE "player_team_members"."status" in ('invited','active');--> statement-breakpoint
CREATE INDEX "professionals_role_idx" ON "professionals" USING btree ("role","available");--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_added_by_agency_id_agencies_id_fk" FOREIGN KEY ("added_by_agency_id") REFERENCES "public"."agencies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "players_id_hash_idx" ON "players" USING btree ("id_hash") WHERE "players"."id_hash" is not null;--> statement-breakpoint
ALTER TABLE "billing_payments" ADD CONSTRAINT "billing_payments_purpose_chk" CHECK ("billing_payments"."purpose" in ('subscription','team_registration','tournament_registration','ticket','merchandise','equipment','sponsorship','donation','platform_service','marketplace','experience','access_fund','media','commission','player_bonus'));--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_id_type_chk" CHECK ("players"."id_type" is null or "players"."id_type" in ('national_id','passport'));