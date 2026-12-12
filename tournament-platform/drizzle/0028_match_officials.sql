CREATE TABLE "fixture_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fixture_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"side" text,
	"player_id" uuid,
	"assist_player_id" uuid,
	"minute" text,
	"text" text,
	"by_user_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "fixture_events_kind_chk" CHECK ("fixture_events"."kind" in ('kickoff','goal','own_goal','yellow','red','half_time','second_half','full_time','note')),
	CONSTRAINT "fixture_events_side_chk" CHECK ("fixture_events"."side" is null or "fixture_events"."side" in ('home','away'))
);
--> statement-breakpoint
ALTER TABLE "organization_invites" DROP CONSTRAINT "organization_invites_role_chk";--> statement-breakpoint
ALTER TABLE "organization_members" DROP CONSTRAINT "organization_members_role_chk";--> statement-breakpoint
ALTER TABLE "fixtures" ADD COLUMN "official_user_id" uuid;--> statement-breakpoint
ALTER TABLE "fixtures" ADD COLUMN "minute" text;--> statement-breakpoint
ALTER TABLE "fixtures" ADD COLUMN "kicked_off_at" timestamp;--> statement-breakpoint
ALTER TABLE "fixture_events" ADD CONSTRAINT "fixture_events_fixture_id_fixtures_id_fk" FOREIGN KEY ("fixture_id") REFERENCES "public"."fixtures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixture_events" ADD CONSTRAINT "fixture_events_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixture_events" ADD CONSTRAINT "fixture_events_assist_player_id_players_id_fk" FOREIGN KEY ("assist_player_id") REFERENCES "public"."players"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixture_events" ADD CONSTRAINT "fixture_events_by_user_id_users_id_fk" FOREIGN KEY ("by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fixture_events_fixture_idx" ON "fixture_events" USING btree ("fixture_id","created_at");--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_official_user_id_users_id_fk" FOREIGN KEY ("official_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fixtures_official_idx" ON "fixtures" USING btree ("official_user_id");--> statement-breakpoint
ALTER TABLE "organization_invites" ADD CONSTRAINT "organization_invites_role_chk" CHECK ("organization_invites"."role" in ('admin','secretary','registrar','competitions','referee_coordinator','match_official','viewer'));--> statement-breakpoint
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_role_chk" CHECK ("organization_members"."role" in ('admin','secretary','registrar','competitions','referee_coordinator','match_official','viewer'));