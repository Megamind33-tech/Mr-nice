CREATE TABLE "camera_health" (
	"camera_id" uuid PRIMARY KEY NOT NULL,
	"device_id" uuid NOT NULL,
	"online" boolean NOT NULL,
	"recording" boolean DEFAULT false NOT NULL,
	"fps" real,
	"bitrate_kbps" integer,
	"width" integer,
	"height" integer,
	"last_segment_at" timestamp with time zone,
	"pending_uploads" integer DEFAULT 0 NOT NULL,
	"free_disk_mb" integer,
	"reported_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cameras" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"venue_id" uuid NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"stream_path" text NOT NULL,
	"position" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "cameras_kind_chk" CHECK ("cameras"."kind" in ('rtsp','srt','hdmi')),
	CONSTRAINT "cameras_path_chk" CHECK ("cameras"."stream_path" ~ '^[a-z0-9][a-z0-9_-]{0,39}$')
);
--> statement-breakpoint
CREATE TABLE "production_devices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"venue_id" uuid NOT NULL,
	"name" text NOT NULL,
	"secret_hash" text NOT NULL,
	"last_seen_at" timestamp with time zone,
	"clock_offset_ms" integer,
	"agent_version" text,
	"revoked_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "production_devices_secret_hash_unique" UNIQUE("secret_hash")
);
--> statement-breakpoint
CREATE TABLE "production_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"venue_id" uuid NOT NULL,
	"fixture_id" uuid,
	"match_id" uuid,
	"title" text NOT NULL,
	"status" text DEFAULT 'planned' NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"started_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "production_sessions_status_chk" CHECK ("production_sessions"."status" in ('planned','recording','ended','cancelled'))
);
--> statement-breakpoint
CREATE TABLE "venues" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"name" text NOT NULL,
	"city" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "camera_health" ADD CONSTRAINT "camera_health_camera_id_cameras_id_fk" FOREIGN KEY ("camera_id") REFERENCES "public"."cameras"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "camera_health" ADD CONSTRAINT "camera_health_device_id_production_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."production_devices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cameras" ADD CONSTRAINT "cameras_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "production_devices" ADD CONSTRAINT "production_devices_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "production_devices" ADD CONSTRAINT "production_devices_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "production_sessions" ADD CONSTRAINT "production_sessions_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "production_sessions" ADD CONSTRAINT "production_sessions_fixture_id_fixtures_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."fixtures"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "production_sessions" ADD CONSTRAINT "production_sessions_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "production_sessions" ADD CONSTRAINT "production_sessions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venues" ADD CONSTRAINT "venues_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cameras_venue_path_idx" ON "cameras" USING btree ("venue_id","stream_path");--> statement-breakpoint
CREATE INDEX "production_devices_venue_idx" ON "production_devices" USING btree ("venue_id");--> statement-breakpoint
CREATE INDEX "production_sessions_venue_idx" ON "production_sessions" USING btree ("venue_id","starts_at");--> statement-breakpoint
CREATE UNIQUE INDEX "production_sessions_one_live_idx" ON "production_sessions" USING btree ("venue_id") WHERE "production_sessions"."status" = 'recording';--> statement-breakpoint
CREATE INDEX "venues_org_idx" ON "venues" USING btree ("organization_id");