ALTER TABLE "ticket_events" ADD COLUMN "design" jsonb;--> statement-breakpoint
ALTER TABLE "ticket_events" ADD COLUMN "status" text DEFAULT 'published' NOT NULL;--> statement-breakpoint
ALTER TABLE "ticket_events" ADD COLUMN "published_at" timestamp;--> statement-breakpoint
UPDATE "ticket_events" SET "published_at" = "created_at";--> statement-breakpoint
ALTER TABLE "ticket_events" ADD CONSTRAINT "ticket_events_status_chk" CHECK ("ticket_events"."status" in ('draft','published'));--> statement-breakpoint
CREATE INDEX "ticket_events_public_idx" ON "ticket_events" USING btree ("status","starts_at");--> statement-breakpoint
CREATE TABLE "ticket_designs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"club_id" uuid NOT NULL,
	"name" text NOT NULL,
	"design" jsonb NOT NULL,
	"created_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ticket_designs" ADD CONSTRAINT "ticket_designs_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_designs" ADD CONSTRAINT "ticket_designs_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ticket_designs_club_idx" ON "ticket_designs" USING btree ("club_id");
