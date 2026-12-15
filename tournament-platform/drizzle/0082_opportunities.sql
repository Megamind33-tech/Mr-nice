ALTER TABLE "clubs" ADD COLUMN IF NOT EXISTS "kind" text DEFAULT 'club' NOT NULL;
--> statement-breakpoint
ALTER TABLE "clubs" ADD COLUMN IF NOT EXISTS "parent_club_id" uuid REFERENCES "clubs"("id") ON DELETE set null;
--> statement-breakpoint
ALTER TABLE "clubs" ADD COLUMN IF NOT EXISTS "verified_at" timestamp;
--> statement-breakpoint
ALTER TABLE "clubs" ADD COLUMN IF NOT EXISTS "verified_by" uuid REFERENCES "users"("id") ON DELETE set null;
--> statement-breakpoint
ALTER TABLE "clubs" ADD CONSTRAINT "clubs_kind_chk" CHECK ("kind" in ('club','academy','community','amateur','university','independent'));
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "opportunities" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "club_id" uuid NOT NULL REFERENCES "clubs"("id") ON DELETE cascade,
  "created_by" uuid REFERENCES "users"("id") ON DELETE set null,
  "kind" text NOT NULL,
  "title" text NOT NULL,
  "description" text NOT NULL,
  "positions" text DEFAULT '' NOT NULL,
  "age_min" integer,
  "age_max" integer,
  "gender" text DEFAULT 'mixed' NOT NULL,
  "level" text NOT NULL,
  "city" text,
  "country" text,
  "event_date" date,
  "deadline" date,
  "requirements" text DEFAULT '' NOT NULL,
  "status" text DEFAULT 'open' NOT NULL,
  "flag_reason" text,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "opportunities_kind_chk" CHECK ("kind" in ('vacancy','trial','academy','talent_id','development')),
  CONSTRAINT "opportunities_status_chk" CHECK ("status" in ('open','closed','filled','removed','flagged')),
  CONSTRAINT "opportunities_gender_chk" CHECK ("gender" in ('men','women','mixed'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "opportunities_club_idx" ON "opportunities" ("club_id","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "opportunities_status_idx" ON "opportunities" ("status","kind");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "opportunity_applications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "opportunity_id" uuid NOT NULL REFERENCES "opportunities"("id") ON DELETE cascade,
  "player_id" uuid NOT NULL REFERENCES "players"("id") ON DELETE cascade,
  "status" text DEFAULT 'submitted' NOT NULL,
  "message" text,
  "attachments" jsonb,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "opportunity_applications_unique" UNIQUE("opportunity_id","player_id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "opportunity_applications_player_idx" ON "opportunity_applications" ("player_id","status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "opportunity_applications_opp_idx" ON "opportunity_applications" ("opportunity_id","status");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "application_messages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "application_id" uuid NOT NULL REFERENCES "opportunity_applications"("id") ON DELETE cascade,
  "sender_user_id" uuid REFERENCES "users"("id") ON DELETE set null,
  "side" text NOT NULL,
  "body" text NOT NULL,
  "status_change" text,
  "created_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "application_messages_side_chk" CHECK ("side" in ('player','team'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "application_messages_app_idx" ON "application_messages" ("application_id","created_at");
