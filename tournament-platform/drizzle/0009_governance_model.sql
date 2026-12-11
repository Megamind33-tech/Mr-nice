CREATE TABLE "club_affiliations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"club_id" uuid NOT NULL,
	"season_id" uuid NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"decided_by" uuid,
	"decided_at" timestamp,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "club_affiliations_uq" UNIQUE("organization_id","club_id","season_id"),
	CONSTRAINT "club_affiliations_status_chk" CHECK ("club_affiliations"."status" in ('pending','approved','rejected','suspended'))
);
--> statement-breakpoint
CREATE TABLE "club_staff" (
	"club_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text NOT NULL,
	"team_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "club_staff_role_chk" CHECK ("club_staff"."role" in ('admin','secretary','coach','team_manager','media','finance'))
);
--> statement-breakpoint
CREATE TABLE "competition_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"competition_season_id" uuid NOT NULL,
	"team_id" uuid NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"group_label" text,
	"seed" integer,
	"points_deducted" integer DEFAULT 0 NOT NULL,
	"paid" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "competition_entries_uq" UNIQUE("competition_season_id","team_id"),
	CONSTRAINT "competition_entries_status_chk" CHECK ("competition_entries"."status" in ('pending','accepted','rejected','withdrawn')),
	CONSTRAINT "competition_entries_deduction_chk" CHECK ("competition_entries"."points_deducted" >= 0)
);
--> statement-breakpoint
CREATE TABLE "competition_seasons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"competition_id" uuid NOT NULL,
	"season_id" uuid NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"rules" jsonb NOT NULL,
	"registration_opens_at" timestamp,
	"registration_closes_at" timestamp,
	"max_teams" integer,
	"entry_fee_cents" integer DEFAULT 0 NOT NULL,
	"currency" text DEFAULT 'USD' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "competition_seasons_uq" UNIQUE("competition_id","season_id"),
	CONSTRAINT "competition_seasons_status_chk" CHECK ("competition_seasons"."status" in ('draft','registration','scheduled','in_progress','completed','cancelled'))
);
--> statement-breakpoint
CREATE TABLE "competitions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"sport_id" uuid NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"format" text NOT NULL,
	"gender" text NOT NULL,
	"age_group" text DEFAULT 'open' NOT NULL,
	"tier" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "competitions_org_slug_uq" UNIQUE("organization_id","slug"),
	CONSTRAINT "competitions_format_chk" CHECK ("competitions"."format" in ('league','knockout','groups_knockout')),
	CONSTRAINT "competitions_gender_chk" CHECK ("competitions"."gender" in ('men','women','mixed')),
	CONSTRAINT "competitions_age_group_chk" CHECK ("competitions"."age_group" = 'open' or "competitions"."age_group" ~ '^U[0-9]{1,2}$')
);
--> statement-breakpoint
CREATE TABLE "fixtures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"competition_season_id" uuid NOT NULL,
	"round" integer NOT NULL,
	"stage" text,
	"home_team_id" uuid,
	"away_team_id" uuid,
	"kickoff_at" timestamp with time zone,
	"venue" text,
	"status" text DEFAULT 'scheduled' NOT NULL,
	"home_score" integer,
	"away_score" integer,
	"winner_team_id" uuid,
	"confirmed_at" timestamp,
	"match_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "fixtures_status_chk" CHECK ("fixtures"."status" in ('scheduled','live','played','postponed','abandoned','cancelled','forfeit')),
	CONSTRAINT "fixtures_distinct_teams_chk" CHECK ("fixtures"."home_team_id" is null or "fixtures"."away_team_id" is null or "fixtures"."home_team_id" <> "fixtures"."away_team_id"),
	CONSTRAINT "fixtures_scores_chk" CHECK (("fixtures"."home_score" is null) = ("fixtures"."away_score" is null) and coalesce("fixtures"."home_score", 0) >= 0 and coalesce("fixtures"."away_score", 0) >= 0)
);
--> statement-breakpoint
CREATE TABLE "organization_members" (
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "organization_members_organization_id_user_id_role_pk" PRIMARY KEY("organization_id","user_id","role"),
	CONSTRAINT "organization_members_role_chk" CHECK ("organization_members"."role" in ('admin','secretary','registrar','competitions','referee_coordinator','viewer'))
);
--> statement-breakpoint
CREATE TABLE "organizations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"parent_id" uuid,
	"sport_id" uuid,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"short_name" text,
	"slug" text NOT NULL,
	"country" text,
	"logo_key" text,
	"website" text,
	"email" text,
	"suspended" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "organizations_slug_unique" UNIQUE("slug"),
	CONSTRAINT "organizations_kind_chk" CHECK ("organizations"."kind" in ('federation','association','region','league_operator')),
	CONSTRAINT "organizations_not_own_parent_chk" CHECK ("organizations"."parent_id" is null or "organizations"."parent_id" <> "organizations"."id")
);
--> statement-breakpoint
CREATE TABLE "player_registrations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"team_id" uuid NOT NULL,
	"organization_id" uuid NOT NULL,
	"season_id" uuid NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"registration_number" text,
	"approved_by" uuid,
	"approved_at" timestamp,
	"ended_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "player_registrations_status_chk" CHECK ("player_registrations"."status" in ('pending','approved','rejected','ended'))
);
--> statement-breakpoint
CREATE TABLE "seasons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"name" text NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"age_cutoff_on" date NOT NULL,
	"status" text DEFAULT 'planning' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "seasons_org_name_uq" UNIQUE("organization_id","name"),
	CONSTRAINT "seasons_dates_chk" CHECK ("seasons"."ends_on" > "seasons"."starts_on"),
	CONSTRAINT "seasons_status_chk" CHECK ("seasons"."status" in ('planning','registration','active','completed','archived'))
);
--> statement-breakpoint
CREATE TABLE "sports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"profile" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "sports_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "teams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"club_id" uuid NOT NULL,
	"sport_id" uuid NOT NULL,
	"name" text NOT NULL,
	"gender" text NOT NULL,
	"age_group" text DEFAULT 'open' NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "teams_club_name_uq" UNIQUE("club_id","name"),
	CONSTRAINT "teams_gender_chk" CHECK ("teams"."gender" in ('men','women','mixed')),
	CONSTRAINT "teams_age_group_chk" CHECK ("teams"."age_group" = 'open' or "teams"."age_group" ~ '^U[0-9]{1,2}$')
);
--> statement-breakpoint
ALTER TABLE "club_affiliations" ADD CONSTRAINT "club_affiliations_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_affiliations" ADD CONSTRAINT "club_affiliations_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_affiliations" ADD CONSTRAINT "club_affiliations_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_affiliations" ADD CONSTRAINT "club_affiliations_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_staff" ADD CONSTRAINT "club_staff_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_staff" ADD CONSTRAINT "club_staff_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "club_staff" ADD CONSTRAINT "club_staff_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competition_entries" ADD CONSTRAINT "competition_entries_competition_season_id_competition_seasons_id_fk" FOREIGN KEY ("competition_season_id") REFERENCES "public"."competition_seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competition_entries" ADD CONSTRAINT "competition_entries_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competition_seasons" ADD CONSTRAINT "competition_seasons_competition_id_competitions_id_fk" FOREIGN KEY ("competition_id") REFERENCES "public"."competitions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competition_seasons" ADD CONSTRAINT "competition_seasons_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competitions" ADD CONSTRAINT "competitions_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competitions" ADD CONSTRAINT "competitions_sport_id_sports_id_fk" FOREIGN KEY ("sport_id") REFERENCES "public"."sports"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_competition_season_id_competition_seasons_id_fk" FOREIGN KEY ("competition_season_id") REFERENCES "public"."competition_seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_home_team_id_teams_id_fk" FOREIGN KEY ("home_team_id") REFERENCES "public"."teams"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_away_team_id_teams_id_fk" FOREIGN KEY ("away_team_id") REFERENCES "public"."teams"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_winner_team_id_teams_id_fk" FOREIGN KEY ("winner_team_id") REFERENCES "public"."teams"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fixtures" ADD CONSTRAINT "fixtures_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_parent_id_organizations_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_sport_id_sports_id_fk" FOREIGN KEY ("sport_id") REFERENCES "public"."sports"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_registrations" ADD CONSTRAINT "player_registrations_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_registrations" ADD CONSTRAINT "player_registrations_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_registrations" ADD CONSTRAINT "player_registrations_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_registrations" ADD CONSTRAINT "player_registrations_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_registrations" ADD CONSTRAINT "player_registrations_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seasons" ADD CONSTRAINT "seasons_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teams" ADD CONSTRAINT "teams_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teams" ADD CONSTRAINT "teams_sport_id_sports_id_fk" FOREIGN KEY ("sport_id") REFERENCES "public"."sports"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "club_affiliations_club_idx" ON "club_affiliations" USING btree ("club_id");--> statement-breakpoint
CREATE UNIQUE INDEX "club_staff_unique_idx" ON "club_staff" USING btree ("club_id","user_id","role",coalesce("team_id", '00000000-0000-0000-0000-000000000000'::uuid));--> statement-breakpoint
CREATE INDEX "club_staff_user_idx" ON "club_staff" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "competition_seasons_season_idx" ON "competition_seasons" USING btree ("season_id");--> statement-breakpoint
CREATE INDEX "fixtures_edition_round_idx" ON "fixtures" USING btree ("competition_season_id","round");--> statement-breakpoint
CREATE INDEX "fixtures_home_idx" ON "fixtures" USING btree ("home_team_id");--> statement-breakpoint
CREATE INDEX "fixtures_away_idx" ON "fixtures" USING btree ("away_team_id");--> statement-breakpoint
CREATE INDEX "organization_members_user_idx" ON "organization_members" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "organizations_parent_idx" ON "organizations" USING btree ("parent_id");--> statement-breakpoint
CREATE UNIQUE INDEX "player_registrations_one_approved_idx" ON "player_registrations" USING btree ("player_id","organization_id","season_id") WHERE "player_registrations"."status" = 'approved';--> statement-breakpoint
CREATE INDEX "player_registrations_team_idx" ON "player_registrations" USING btree ("team_id","season_id");--> statement-breakpoint
-- Sport profiles. Keep in step with SPORT_PROFILES in src/lib/governance.ts.
INSERT INTO "sports" ("slug", "name", "profile") VALUES
  ('football', 'Football', '{"periods":{"count":2,"minutes":45},"scoreUnit":"goals","drawsAllowed":true,"knockoutTiebreak":["extra_time","penalties"],"positions":["Goalkeeper","Defender","Midfielder","Forward"],"onField":11,"maxSquad":23,"defaultPoints":{"win":3,"draw":1,"loss":0,"forfeitScore":[3,0]}}'::jsonb),
  ('futsal', 'Futsal', '{"periods":{"count":2,"minutes":20},"scoreUnit":"goals","drawsAllowed":true,"knockoutTiebreak":["extra_time","penalties"],"positions":["Goalkeeper","Defender","Winger","Pivot"],"onField":5,"maxSquad":14,"defaultPoints":{"win":3,"draw":1,"loss":0,"forfeitScore":[3,0]}}'::jsonb),
  ('netball', 'Netball', '{"periods":{"count":4,"minutes":15},"scoreUnit":"goals","drawsAllowed":true,"knockoutTiebreak":["extra_time","golden_goal"],"positions":["GS","GA","WA","C","WD","GD","GK"],"onField":7,"maxSquad":12,"defaultPoints":{"win":2,"draw":1,"loss":0,"forfeitScore":[10,0]}}'::jsonb),
  ('basketball', 'Basketball', '{"periods":{"count":4,"minutes":10},"scoreUnit":"points","drawsAllowed":false,"knockoutTiebreak":["overtime"],"positions":["Point guard","Shooting guard","Small forward","Power forward","Center"],"onField":5,"maxSquad":12,"defaultPoints":{"win":2,"draw":0,"loss":1,"forfeitScore":[20,0]}}'::jsonb),
  ('rugby', 'Rugby union', '{"periods":{"count":2,"minutes":40},"scoreUnit":"points","drawsAllowed":true,"knockoutTiebreak":["extra_time","golden_goal"],"positions":["Prop","Hooker","Lock","Flanker","Number 8","Scrum-half","Fly-half","Centre","Wing","Fullback"],"onField":15,"maxSquad":23,"defaultPoints":{"win":4,"draw":2,"loss":0,"forfeitScore":[28,0]}}'::jsonb),
  ('volleyball', 'Volleyball', '{"periods":{"count":5,"minutes":0},"scoreUnit":"points","drawsAllowed":false,"knockoutTiebreak":[],"positions":["Setter","Outside hitter","Opposite","Middle blocker","Libero"],"onField":6,"maxSquad":14,"defaultPoints":{"win":3,"draw":0,"loss":0,"forfeitScore":[3,0]}}'::jsonb)
ON CONFLICT ("slug") DO NOTHING;
