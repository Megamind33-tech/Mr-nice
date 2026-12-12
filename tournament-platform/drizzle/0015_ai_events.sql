CREATE TABLE "ai_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"session_id" uuid NOT NULL,
	"camera_id" uuid,
	"kind" text NOT NULL,
	"confidence" real NOT NULL,
	"event_at" timestamp (3) with time zone NOT NULL,
	"why" text NOT NULL,
	"model" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"decided_at" timestamp with time zone,
	"decided_via" text,
	"decided_by" uuid,
	"sent_to_box" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "ai_events_kind_chk" CHECK ("ai_events"."kind" in ('dangerous_attack','shot','goal','save','near_miss','corner','foul')),
	CONSTRAINT "ai_events_status_chk" CHECK ("ai_events"."status" in ('pending','accepted','rejected')),
	CONSTRAINT "ai_events_confidence_chk" CHECK ("ai_events"."confidence" >= 0 and "ai_events"."confidence" <= 1)
);
--> statement-breakpoint
ALTER TABLE "venues" ADD COLUMN "detector_thresholds" jsonb;--> statement-breakpoint
ALTER TABLE "ai_events" ADD CONSTRAINT "ai_events_session_id_production_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."production_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_events" ADD CONSTRAINT "ai_events_camera_id_cameras_id_fk" FOREIGN KEY ("camera_id") REFERENCES "public"."cameras"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ai_events" ADD CONSTRAINT "ai_events_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_events_session_idx" ON "ai_events" USING btree ("session_id","event_at");