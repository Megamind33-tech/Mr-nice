CREATE TABLE "replays" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bookmark_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"camera_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"note" text,
	"event_at" timestamp (3) with time zone NOT NULL,
	"started_at" timestamp (3) with time zone NOT NULL,
	"duration_ms" integer NOT NULL,
	"partial" boolean DEFAULT false NOT NULL,
	"storage_key" text NOT NULL,
	"size_bytes" bigint NOT NULL,
	"sha256" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "replays_storage_key_unique" UNIQUE("storage_key"),
	CONSTRAINT "replays_kind_chk" CHECK ("replays"."kind" in ('goal','chance','save','foul','card','corner','other')),
	CONSTRAINT "replays_duration_chk" CHECK ("replays"."duration_ms" > 0 and "replays"."duration_ms" <= 300000)
);
--> statement-breakpoint
ALTER TABLE "replays" ADD CONSTRAINT "replays_session_id_production_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."production_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "replays" ADD CONSTRAINT "replays_camera_id_cameras_id_fk" FOREIGN KEY ("camera_id") REFERENCES "public"."cameras"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "replays_bookmark_camera_idx" ON "replays" USING btree ("bookmark_id","camera_id");--> statement-breakpoint
CREATE INDEX "replays_session_idx" ON "replays" USING btree ("session_id","event_at");