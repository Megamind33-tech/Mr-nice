CREATE TABLE "agencies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"licence_number" text,
	"licence_authority" text,
	"verified_at" timestamp,
	"country" text,
	"about" text,
	"contact_email" text NOT NULL,
	"suspended" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "agencies_slug_unique" UNIQUE("slug"),
	CONSTRAINT "agencies_kind_chk" CHECK ("agencies"."kind" in ('agent','scout','both'))
);
--> statement-breakpoint
CREATE TABLE "agency_members" (
	"agency_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "agency_members_agency_id_user_id_pk" PRIMARY KEY("agency_id","user_id"),
	CONSTRAINT "agency_members_role_chk" CHECK ("agency_members"."role" in ('admin','member'))
);
--> statement-breakpoint
CREATE TABLE "agency_shortlist" (
	"agency_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"stage" text DEFAULT 'watch' NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "agency_shortlist_agency_id_player_id_pk" PRIMARY KEY("agency_id","player_id"),
	CONSTRAINT "agency_shortlist_stage_chk" CHECK ("agency_shortlist"."stage" in ('watch','scouted','contacted','trial'))
);
--> statement-breakpoint
CREATE TABLE "clip_view_days" (
	"clip_id" uuid NOT NULL,
	"day" date NOT NULL,
	"views" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "clip_view_days_clip_id_day_pk" PRIMARY KEY("clip_id","day")
);
--> statement-breakpoint
CREATE TABLE "market_enquiries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid NOT NULL,
	"from_user_id" uuid NOT NULL,
	"message" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "market_listings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"seller_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"category" text NOT NULL,
	"price_minor" bigint,
	"currency" text NOT NULL,
	"price_unit" text NOT NULL,
	"condition" text,
	"size" text,
	"city" text,
	"country" text,
	"image_key" text,
	"contact_email" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"hidden" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "market_listings_kind_chk" CHECK ("market_listings"."kind" in ('service','gear')),
	CONSTRAINT "market_listings_unit_chk" CHECK ("market_listings"."price_unit" in ('fixed','hour','session','day','month','ask')),
	CONSTRAINT "market_listings_status_chk" CHECK ("market_listings"."status" in ('active','paused','sold')),
	CONSTRAINT "market_listings_price_chk" CHECK (("market_listings"."price_unit" = 'ask' and "market_listings"."price_minor" is null) or ("market_listings"."price_unit" <> 'ask' and "market_listings"."price_minor" > 0)),
	CONSTRAINT "market_listings_condition_chk" CHECK ("market_listings"."condition" is null or "market_listings"."condition" in ('new','like_new','good','fair'))
);
--> statement-breakpoint
CREATE TABLE "player_assessments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"club_id" uuid NOT NULL,
	"coach_id" uuid,
	"assessed_on" date NOT NULL,
	"technical" integer NOT NULL,
	"tactical" integer NOT NULL,
	"physical" integer NOT NULL,
	"mental" integer NOT NULL,
	"strengths" text NOT NULL,
	"targets" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "player_assessments_scores_chk" CHECK ("player_assessments"."technical" between 1 and 10 and "player_assessments"."tactical" between 1 and 10 and "player_assessments"."physical" between 1 and 10 and "player_assessments"."mental" between 1 and 10)
);
--> statement-breakpoint
CREATE TABLE "player_tests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"club_id" uuid NOT NULL,
	"test" text NOT NULL,
	"value" real NOT NULL,
	"tested_on" date NOT NULL,
	"recorded_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "player_tests_value_chk" CHECK ("player_tests"."value" > 0)
);
--> statement-breakpoint
CREATE TABLE "representations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agency_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"status" text DEFAULT 'requested' NOT NULL,
	"message" text,
	"ends_on" date,
	"requested_by" uuid,
	"player_consent_at" timestamp,
	"guardian_name" text,
	"guardian_consent_at" timestamp,
	"guardian_recorded_by" uuid,
	"ended_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "representations_status_chk" CHECK ("representations"."status" in ('requested','active','declined','ended'))
);
--> statement-breakpoint
CREATE TABLE "scout_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agency_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"author_id" uuid,
	"watched_on" date NOT NULL,
	"context" text NOT NULL,
	"technical" integer NOT NULL,
	"tactical" integer NOT NULL,
	"physical" integer NOT NULL,
	"mental" integer NOT NULL,
	"potential" text NOT NULL,
	"recommendation" text NOT NULL,
	"strengths" text NOT NULL,
	"weaknesses" text NOT NULL,
	"summary" text NOT NULL,
	"shared_with_club" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "scout_reports_scores_chk" CHECK ("scout_reports"."technical" between 1 and 10 and "scout_reports"."tactical" between 1 and 10 and "scout_reports"."physical" between 1 and 10 and "scout_reports"."mental" between 1 and 10),
	CONSTRAINT "scout_reports_potential_chk" CHECK ("scout_reports"."potential" in ('local','national','continental','international')),
	CONSTRAINT "scout_reports_rec_chk" CHECK ("scout_reports"."recommendation" in ('pass','monitor','trial','sign'))
);
--> statement-breakpoint
CREATE TABLE "transfer_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offer_id" uuid NOT NULL,
	"user_id" uuid,
	"side" text NOT NULL,
	"action" text NOT NULL,
	"fee_minor" bigint,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transfer_offers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"seller_club_id" uuid NOT NULL,
	"buyer_club_id" uuid NOT NULL,
	"agency_id" uuid,
	"kind" text NOT NULL,
	"fee_minor" bigint DEFAULT 0 NOT NULL,
	"currency" text NOT NULL,
	"loan_ends_on" date,
	"sell_on_percent" integer DEFAULT 0 NOT NULL,
	"terms" text,
	"status" text DEFAULT 'negotiating' NOT NULL,
	"turn" text DEFAULT 'seller' NOT NULL,
	"player_consent_at" timestamp,
	"player_consent_by" uuid,
	"guardian_name" text,
	"guardian_consent_at" timestamp,
	"guardian_recorded_by" uuid,
	"expires_at" timestamp NOT NULL,
	"completed_at" timestamp,
	"created_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "transfer_offers_kind_chk" CHECK ("transfer_offers"."kind" in ('permanent','loan','free')),
	CONSTRAINT "transfer_offers_status_chk" CHECK ("transfer_offers"."status" in ('negotiating','agreed','completed','declined','withdrawn','player_declined')),
	CONSTRAINT "transfer_offers_turn_chk" CHECK ("transfer_offers"."turn" in ('seller','buyer')),
	CONSTRAINT "transfer_offers_fee_chk" CHECK ("transfer_offers"."fee_minor" >= 0 and ("transfer_offers"."kind" <> 'free' or "transfer_offers"."fee_minor" = 0)),
	CONSTRAINT "transfer_offers_sellon_chk" CHECK ("transfer_offers"."sell_on_percent" between 0 and 50),
	CONSTRAINT "transfer_offers_clubs_chk" CHECK ("transfer_offers"."seller_club_id" <> "transfer_offers"."buyer_club_id")
);
--> statement-breakpoint
ALTER TABLE "match_players" ADD COLUMN "minutes" integer;--> statement-breakpoint
ALTER TABLE "match_players" ADD COLUMN "rating" integer;--> statement-breakpoint
ALTER TABLE "agency_members" ADD CONSTRAINT "agency_members_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agency_members" ADD CONSTRAINT "agency_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agency_shortlist" ADD CONSTRAINT "agency_shortlist_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agency_shortlist" ADD CONSTRAINT "agency_shortlist_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clip_view_days" ADD CONSTRAINT "clip_view_days_clip_id_clips_id_fk" FOREIGN KEY ("clip_id") REFERENCES "public"."clips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_enquiries" ADD CONSTRAINT "market_enquiries_listing_id_market_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."market_listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_enquiries" ADD CONSTRAINT "market_enquiries_from_user_id_users_id_fk" FOREIGN KEY ("from_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_listings" ADD CONSTRAINT "market_listings_seller_id_users_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_assessments" ADD CONSTRAINT "player_assessments_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_assessments" ADD CONSTRAINT "player_assessments_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_assessments" ADD CONSTRAINT "player_assessments_coach_id_users_id_fk" FOREIGN KEY ("coach_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_tests" ADD CONSTRAINT "player_tests_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_tests" ADD CONSTRAINT "player_tests_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_tests" ADD CONSTRAINT "player_tests_recorded_by_users_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "representations" ADD CONSTRAINT "representations_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "representations" ADD CONSTRAINT "representations_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "representations" ADD CONSTRAINT "representations_requested_by_users_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "representations" ADD CONSTRAINT "representations_guardian_recorded_by_users_id_fk" FOREIGN KEY ("guardian_recorded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scout_reports" ADD CONSTRAINT "scout_reports_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scout_reports" ADD CONSTRAINT "scout_reports_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scout_reports" ADD CONSTRAINT "scout_reports_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_events" ADD CONSTRAINT "transfer_events_offer_id_transfer_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."transfer_offers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_events" ADD CONSTRAINT "transfer_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_offers" ADD CONSTRAINT "transfer_offers_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_offers" ADD CONSTRAINT "transfer_offers_seller_club_id_clubs_id_fk" FOREIGN KEY ("seller_club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_offers" ADD CONSTRAINT "transfer_offers_buyer_club_id_clubs_id_fk" FOREIGN KEY ("buyer_club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_offers" ADD CONSTRAINT "transfer_offers_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_offers" ADD CONSTRAINT "transfer_offers_player_consent_by_users_id_fk" FOREIGN KEY ("player_consent_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_offers" ADD CONSTRAINT "transfer_offers_guardian_recorded_by_users_id_fk" FOREIGN KEY ("guardian_recorded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_offers" ADD CONSTRAINT "transfer_offers_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "agency_members_user_idx" ON "agency_members" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "market_enquiries_listing_idx" ON "market_enquiries" USING btree ("listing_id");--> statement-breakpoint
CREATE INDEX "market_listings_kind_idx" ON "market_listings" USING btree ("kind","status");--> statement-breakpoint
CREATE INDEX "player_assessments_player_idx" ON "player_assessments" USING btree ("player_id","assessed_on");--> statement-breakpoint
CREATE INDEX "player_tests_player_idx" ON "player_tests" USING btree ("player_id","test","tested_on");--> statement-breakpoint
CREATE UNIQUE INDEX "representations_one_active_idx" ON "representations" USING btree ("player_id") WHERE "representations"."status" = 'active';--> statement-breakpoint
CREATE INDEX "representations_agency_idx" ON "representations" USING btree ("agency_id");--> statement-breakpoint
CREATE INDEX "scout_reports_player_idx" ON "scout_reports" USING btree ("player_id");--> statement-breakpoint
CREATE INDEX "scout_reports_agency_idx" ON "scout_reports" USING btree ("agency_id");--> statement-breakpoint
CREATE INDEX "transfer_events_offer_idx" ON "transfer_events" USING btree ("offer_id");--> statement-breakpoint
CREATE INDEX "transfer_offers_player_idx" ON "transfer_offers" USING btree ("player_id");--> statement-breakpoint
CREATE INDEX "transfer_offers_seller_idx" ON "transfer_offers" USING btree ("seller_club_id");--> statement-breakpoint
CREATE INDEX "transfer_offers_buyer_idx" ON "transfer_offers" USING btree ("buyer_club_id");--> statement-breakpoint
CREATE UNIQUE INDEX "transfer_offers_one_open_idx" ON "transfer_offers" USING btree ("player_id","buyer_club_id") WHERE "transfer_offers"."status" in ('negotiating','agreed');