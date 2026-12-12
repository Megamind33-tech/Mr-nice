CREATE TABLE "lounge_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"room" text NOT NULL,
	"user_id" uuid NOT NULL,
	"body" text NOT NULL,
	"hidden" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "lounge_messages_body_chk" CHECK (char_length("lounge_messages"."body") between 1 and 280),
	CONSTRAINT "lounge_messages_room_chk" CHECK ("lounge_messages"."room" = 'gsn' or "lounge_messages"."room" ~ '^(club|live):[0-9a-f-]{36}$')
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "display_name" text;--> statement-breakpoint
ALTER TABLE "lounge_messages" ADD CONSTRAINT "lounge_messages_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lounge_messages_room_idx" ON "lounge_messages" USING btree ("room","created_at");