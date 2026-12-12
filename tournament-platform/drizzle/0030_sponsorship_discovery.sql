CREATE TABLE "fee_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"basis_points" integer NOT NULL,
	"active_from" timestamp DEFAULT now() NOT NULL,
	"created_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "fee_rules_kind_chk" CHECK ("fee_rules"."kind" in ('sponsorship','equipment','services','tickets','advertising')),
	CONSTRAINT "fee_rules_bp_chk" CHECK ("fee_rules"."basis_points" between 0 and 3000)
);
--> statement-breakpoint
CREATE TABLE "offer_deliverables" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"offer_id" uuid NOT NULL,
	"title" text NOT NULL,
	"due_on" date,
	"status" text DEFAULT 'due' NOT NULL,
	"proof_url" text,
	"proof_note" text,
	"delivered_at" timestamp,
	"confirmed_at" timestamp,
	"created_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "offer_deliverables_status_chk" CHECK ("offer_deliverables"."status" in ('due','delivered','confirmed'))
);
--> statement-breakpoint
CREATE TABLE "sponsorship_packages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"club_id" uuid,
	"player_id" uuid,
	"title" text NOT NULL,
	"placements" text[] NOT NULL,
	"description" text NOT NULL,
	"price_minor" bigint,
	"currency" text NOT NULL,
	"period" text NOT NULL,
	"slots" integer DEFAULT 1 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "sponsorship_packages_owner_chk" CHECK (("sponsorship_packages"."club_id" is null) <> ("sponsorship_packages"."player_id" is null)),
	CONSTRAINT "sponsorship_packages_price_chk" CHECK ("sponsorship_packages"."price_minor" is null or "sponsorship_packages"."price_minor" > 0),
	CONSTRAINT "sponsorship_packages_period_chk" CHECK ("sponsorship_packages"."period" in ('season','year','month','match','one_off')),
	CONSTRAINT "sponsorship_packages_slots_chk" CHECK ("sponsorship_packages"."slots" between 1 and 50)
);
--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "budget_min_minor" bigint;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "budget_max_minor" bigint;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "budget_currency" text;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "target_countries" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "wanted_placements" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "objectives" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "open_to_applications" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD COLUMN "origin" text DEFAULT 'brand' NOT NULL;--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD COLUMN "package_id" uuid;--> statement-breakpoint
ALTER TABLE "fee_rules" ADD CONSTRAINT "fee_rules_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offer_deliverables" ADD CONSTRAINT "offer_deliverables_offer_id_sponsorship_offers_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."sponsorship_offers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offer_deliverables" ADD CONSTRAINT "offer_deliverables_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sponsorship_packages" ADD CONSTRAINT "sponsorship_packages_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sponsorship_packages" ADD CONSTRAINT "sponsorship_packages_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fee_rules_kind_idx" ON "fee_rules" USING btree ("kind","active_from");--> statement-breakpoint
CREATE INDEX "offer_deliverables_offer_idx" ON "offer_deliverables" USING btree ("offer_id");--> statement-breakpoint
CREATE INDEX "sponsorship_packages_club_idx" ON "sponsorship_packages" USING btree ("club_id");--> statement-breakpoint
CREATE INDEX "sponsorship_packages_player_idx" ON "sponsorship_packages" USING btree ("player_id");--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD CONSTRAINT "sponsorship_offers_package_id_sponsorship_packages_id_fk" FOREIGN KEY ("package_id") REFERENCES "public"."sponsorship_packages"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD CONSTRAINT "sponsorship_offers_origin_chk" CHECK ("sponsorship_offers"."origin" in ('brand','recipient'));--> statement-breakpoint
INSERT INTO "fee_rules" ("kind", "basis_points") VALUES ('sponsorship', 1000), ('equipment', 750), ('services', 750), ('tickets', 500), ('advertising', 1500);
