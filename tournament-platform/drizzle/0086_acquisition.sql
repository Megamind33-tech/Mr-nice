CREATE TABLE IF NOT EXISTS "acquisition_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "event" text NOT NULL,
  "user_id" uuid REFERENCES "users"("id") ON DELETE set null,
  "source" text,
  "medium" text,
  "campaign" text,
  "content" text,
  "consented" boolean DEFAULT false NOT NULL,
  "sent_to_meta" boolean DEFAULT false NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "acquisition_events_idx" ON "acquisition_events" ("event","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "acquisition_events_campaign_idx" ON "acquisition_events" ("campaign","created_at");
