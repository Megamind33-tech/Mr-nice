CREATE TABLE "clip_likes" (
	"clip_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "clip_likes_clip_id_user_id_pk" PRIMARY KEY("clip_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "clip_players" (
	"clip_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	CONSTRAINT "clip_players_clip_id_player_id_pk" PRIMARY KEY("clip_id","player_id")
);
--> statement-breakpoint
CREATE TABLE "clips" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"video_id" uuid NOT NULL,
	"club_id" uuid NOT NULL,
	"created_by" uuid,
	"start_sec" integer NOT NULL,
	"end_sec" integer NOT NULL,
	"caption" text NOT NULL,
	"hidden" boolean DEFAULT false NOT NULL,
	"views" integer DEFAULT 0 NOT NULL,
	"completions" integer DEFAULT 0 NOT NULL,
	"watch_ms" bigint DEFAULT 0 NOT NULL,
	"likes" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "clips_length_chk" CHECK ("clips"."end_sec" - "clips"."start_sec" between 3 and 90 and "clips"."start_sec" >= 0)
);
--> statement-breakpoint
CREATE TABLE "player_follows" (
	"player_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "player_follows_player_id_user_id_pk" PRIMARY KEY("player_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "bio" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "claim_token_hash" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "claim_expires_at" timestamp;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "player_id" uuid;--> statement-breakpoint
ALTER TABLE "clip_likes" ADD CONSTRAINT "clip_likes_clip_id_clips_id_fk" FOREIGN KEY ("clip_id") REFERENCES "public"."clips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clip_likes" ADD CONSTRAINT "clip_likes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clip_players" ADD CONSTRAINT "clip_players_clip_id_clips_id_fk" FOREIGN KEY ("clip_id") REFERENCES "public"."clips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clip_players" ADD CONSTRAINT "clip_players_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clips" ADD CONSTRAINT "clips_video_id_match_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."match_videos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clips" ADD CONSTRAINT "clips_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clips" ADD CONSTRAINT "clips_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_follows" ADD CONSTRAINT "player_follows_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_follows" ADD CONSTRAINT "player_follows_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "clip_players_player_idx" ON "clip_players" USING btree ("player_id");--> statement-breakpoint
CREATE INDEX "clips_created_idx" ON "clips" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "clips_club_idx" ON "clips" USING btree ("club_id");--> statement-breakpoint
CREATE INDEX "player_follows_user_idx" ON "player_follows" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_user_id_unique" UNIQUE("user_id");