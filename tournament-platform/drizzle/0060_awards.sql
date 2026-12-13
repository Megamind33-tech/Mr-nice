-- GSN Awards: editions, categories, open nominations, a shortlist of finalists, one fan vote per category, a jury share. Additive.
CREATE TABLE IF NOT EXISTS "award_editions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"intro" text,
	"stage" text DEFAULT 'draft' NOT NULL,
	"jury_weight_bp" integer DEFAULT 5000 NOT NULL,
	"ceremony_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "award_editions_stage_chk" CHECK ("stage" in ('draft','nominations','shortlisting','voting','counting','results')),
	CONSTRAINT "award_editions_weight_chk" CHECK ("jury_weight_bp" between 0 and 10000)
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "award_editions_slug_idx" ON "award_editions" ("slug");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "award_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"edition_id" uuid NOT NULL REFERENCES "award_editions"("id") ON DELETE cascade,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"nominee_kind" text DEFAULT 'player' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "award_categories_kind_chk" CHECK ("nominee_kind" in ('player','club','person','moment'))
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "award_categories_slug_idx" ON "award_categories" ("edition_id","slug");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "award_nominations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category_id" uuid NOT NULL REFERENCES "award_categories"("id") ON DELETE cascade,
	"nominee_key" text NOT NULL,
	"nominee_name" text NOT NULL,
	"link" text,
	"reason" text NOT NULL,
	"user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
	"hidden" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "award_nominations_once_idx" ON "award_nominations" ("category_id","user_id","nominee_key");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "award_nominations_cat_idx" ON "award_nominations" ("category_id","nominee_key");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "award_finalists" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category_id" uuid NOT NULL REFERENCES "award_categories"("id") ON DELETE cascade,
	"nominee_key" text NOT NULL,
	"name" text NOT NULL,
	"link" text,
	"blurb" text,
	"jury_points" integer DEFAULT 0 NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "award_finalists_jury_chk" CHECK ("jury_points" >= 0)
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "award_finalists_key_idx" ON "award_finalists" ("category_id","nominee_key");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "award_votes" (
	"category_id" uuid NOT NULL REFERENCES "award_categories"("id") ON DELETE cascade,
	"user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
	"finalist_id" uuid NOT NULL REFERENCES "award_finalists"("id") ON DELETE cascade,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "award_votes_pk" PRIMARY KEY ("category_id","user_id")
);
