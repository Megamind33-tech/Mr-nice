CREATE TABLE "recording_segments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"camera_id" uuid NOT NULL,
	"device_id" uuid,
	"started_at" timestamp (3) with time zone NOT NULL,
	"duration_ms" integer NOT NULL,
	"storage_key" text NOT NULL,
	"size_bytes" bigint NOT NULL,
	"sha256" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "recording_segments_storage_key_unique" UNIQUE("storage_key"),
	CONSTRAINT "recording_segments_duration_chk" CHECK ("recording_segments"."duration_ms" > 0 and "recording_segments"."duration_ms" <= 60000)
);
--> statement-breakpoint
ALTER TABLE "recording_segments" ADD CONSTRAINT "recording_segments_session_id_production_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."production_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recording_segments" ADD CONSTRAINT "recording_segments_camera_id_cameras_id_fk" FOREIGN KEY ("camera_id") REFERENCES "public"."cameras"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recording_segments" ADD CONSTRAINT "recording_segments_device_id_production_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."production_devices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "recording_segments_cam_start_idx" ON "recording_segments" USING btree ("session_id","camera_id","started_at");