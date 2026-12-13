CREATE TABLE "site_promotions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"theme" text NOT NULL,
	"headline" text NOT NULL,
	"body" text,
	"cta_label" text,
	"cta_href" text,
	"countries" text[] DEFAULT '{}'::text[] NOT NULL,
	"exclude_countries" text[] DEFAULT '{}'::text[] NOT NULL,
	"yearly" boolean DEFAULT false NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"priority" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "site_promotions" ADD CONSTRAINT "site_promotions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
INSERT INTO "site_promotions" ("theme", "headline", "body", "cta_label", "cta_href", "yearly", "starts_on", "ends_on", "priority") VALUES
 ('christmas', 'Merry Christmas from GSN', 'Catch up on the season''s best matches and clips.', 'Watch highlights', '/videos', true, '2026-12-01', '2026-12-26', 10),
 ('new_year', 'Happy New Year from GSN', 'A new season of football starts here.', 'Find a tournament', '/tournaments', true, '2026-12-27', '2027-01-02', 10),
 ('halloween', 'Happy Halloween', 'Scary-good goals in this week''s clips.', 'Watch clips', '/feed', true, '2026-10-25', '2026-10-31', 10),
 ('national_day', 'Happy {{national_day}}, {{country}}', 'Celebrating football in {{country}} today.', 'Clubs near you', '/clubs', true, '2026-01-01', '2026-12-31', 20);
