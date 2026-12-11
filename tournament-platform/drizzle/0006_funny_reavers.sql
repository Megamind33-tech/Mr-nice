ALTER TABLE "match_videos" ADD COLUMN "title" text;--> statement-breakpoint
ALTER TABLE "match_videos" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "match_videos" ADD COLUMN "duration_sec" integer;--> statement-breakpoint
ALTER TABLE "match_videos" ADD COLUMN "thumb_key" text;--> statement-breakpoint
ALTER TABLE "match_videos" ADD COLUMN "views" integer DEFAULT 0 NOT NULL;