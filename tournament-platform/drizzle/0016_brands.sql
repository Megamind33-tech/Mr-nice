CREATE TABLE "brand_members" (
	"brand_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "brand_members_brand_id_user_id_pk" PRIMARY KEY("brand_id","user_id"),
	CONSTRAINT "brand_members_role_chk" CHECK ("brand_members"."role" in ('admin','manager'))
);
--> statement-breakpoint
CREATE TABLE "brand_shortlist" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"brand_id" uuid NOT NULL,
	"club_id" uuid,
	"player_id" uuid,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "brand_shortlist_target_chk" CHECK (("brand_shortlist"."club_id" is null) <> ("brand_shortlist"."player_id" is null))
);
--> statement-breakpoint
CREATE TABLE "brands" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"industry" text NOT NULL,
	"website" text,
	"country" text,
	"about" text,
	"logo_key" text,
	"contact_email" text NOT NULL,
	"suspended" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "brands_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "offer_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offer_id" uuid NOT NULL,
	"user_id" uuid,
	"side" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "offer_messages_side_chk" CHECK ("offer_messages"."side" in ('brand','recipient'))
);
--> statement-breakpoint
CREATE TABLE "sponsorship_offers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"brand_id" uuid NOT NULL,
	"club_id" uuid,
	"player_id" uuid,
	"title" text NOT NULL,
	"placements" text[] NOT NULL,
	"brief" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"currency" text DEFAULT 'USD' NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"status" text DEFAULT 'sent' NOT NULL,
	"sent_by" uuid,
	"decided_by" uuid,
	"decided_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "sponsorship_offers_target_chk" CHECK (("sponsorship_offers"."club_id" is null) <> ("sponsorship_offers"."player_id" is null)),
	CONSTRAINT "sponsorship_offers_status_chk" CHECK ("sponsorship_offers"."status" in ('sent','accepted','declined','withdrawn','completed','cancelled')),
	CONSTRAINT "sponsorship_offers_amount_chk" CHECK ("sponsorship_offers"."amount_cents" > 0),
	CONSTRAINT "sponsorship_offers_dates_chk" CHECK ("sponsorship_offers"."ends_on" >= "sponsorship_offers"."starts_on")
);
--> statement-breakpoint
ALTER TABLE "brand_members" ADD CONSTRAINT "brand_members_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brand_members" ADD CONSTRAINT "brand_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brand_shortlist" ADD CONSTRAINT "brand_shortlist_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brand_shortlist" ADD CONSTRAINT "brand_shortlist_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brand_shortlist" ADD CONSTRAINT "brand_shortlist_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offer_messages" ADD CONSTRAINT "offer_messages_offer_id_sponsorship_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."sponsorship_offers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offer_messages" ADD CONSTRAINT "offer_messages_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD CONSTRAINT "sponsorship_offers_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD CONSTRAINT "sponsorship_offers_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD CONSTRAINT "sponsorship_offers_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD CONSTRAINT "sponsorship_offers_sent_by_users_id_fk" FOREIGN KEY ("sent_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD CONSTRAINT "sponsorship_offers_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "brand_members_user_idx" ON "brand_members" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "brand_shortlist_unique_idx" ON "brand_shortlist" USING btree ("brand_id",coalesce("club_id", "player_id"));--> statement-breakpoint
CREATE INDEX "offer_messages_offer_idx" ON "offer_messages" USING btree ("offer_id");--> statement-breakpoint
CREATE INDEX "sponsorship_offers_brand_idx" ON "sponsorship_offers" USING btree ("brand_id");--> statement-breakpoint
CREATE INDEX "sponsorship_offers_club_idx" ON "sponsorship_offers" USING btree ("club_id");--> statement-breakpoint
CREATE INDEX "sponsorship_offers_player_idx" ON "sponsorship_offers" USING btree ("player_id");