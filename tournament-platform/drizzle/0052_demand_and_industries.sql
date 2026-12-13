CREATE TABLE "industry_templates" (
	"key" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"offer" text NOT NULL,
	"business_benefit" text NOT NULL,
	"beneficiary_benefit" text NOT NULL,
	"model" text NOT NULL,
	"fee_kind" text NOT NULL,
	"need_kinds" text[] NOT NULL,
	"metrics" text NOT NULL,
	"licensed" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "industry_templates_model_chk" CHECK ("industry_templates"."model" in ('sponsorship','purchase','advertising','commission'))
);
--> statement-breakpoint
ALTER TABLE "club_needs" ADD COLUMN "on_board" boolean DEFAULT true NOT NULL;--> statement-breakpoint
INSERT INTO "industry_templates" ("key","name","offer","business_benefit","beneficiary_benefit","model","fee_kind","need_kinds","metrics","licensed","sort") VALUES
('hotel','Hotels and lodging','Rooms for travelling teams, officials and tournament guests, at a club rate.','Midweek and off-season occupancy from teams that travel every season; your name on tournament pages.','Lower-cost, reliable rooms for away trips and tournaments.','purchase','services',ARRAY['accommodation'],'Club quotes accepted, room-nights ordered and paid through GSN.',false,10),
('transport','Transport and coaches','Team coaches, minibuses and match-day shuttles.','Repeat bookings from clubs with fixed fixture calendars; combined demand from several clubs at once.','Safe, booked transport for squads and fans.','purchase','services',ARRAY['transport'],'Quotes accepted, trips ordered and paid through GSN, ratings from clubs.',false,20),
('catering','Catering and food','Match-day food, team meals and tournament catering.','Steady volume on match days and at tournaments; a fan audience at every home game.','Fed players and a better match day for fans.','purchase','services',ARRAY['catering'],'Orders paid through GSN; meals as in-kind sponsorship recorded at agreed value.',false,30),
('medical','Medical, physio and health','Physiotherapy, injury assessment and match-day medical cover.','Long-term patients from clubs and academies; a visible role in player welfare.','Faster, safer care for players.','purchase','services',ARRAY['medical'],'Bookings and orders only. GSN stores no clinical notes.',true,40),
('construction','Construction and facilities','Pitch, changing-room and floodlight work, and facility maintenance.','Projects funded through infrastructure campaigns and sponsorship; naming opportunities.','Better, safer facilities.','sponsorship','sponsorship',ARRAY['facilities'],'Committed, paid (confirmed) and delivered contributions, kept apart.',false,50),
('media','Media, filming and printing','Match filming, photography, kit printing and design.','Regular work from clubs and tournaments; your credit on match videos.','Professional media and kit at club prices.','purchase','equipment',ARRAY['media','kit'],'Quotes accepted, orders paid, tracked clicks on campaigns.',false,60),
('finance','Banking and finance','Club accounts, payment services and savings for players, listed with your licence number.','Young customers and club accounts; trust from association with local sport.','Access to financial services suited to clubs and players.','advertising','advertising',ARRAY[]::text[],'Campaign placements, measured clicks and verified publications. GSN quotes and underwrites nothing.',true,70),
('insurance','Insurance','Player injury cover, travel and event insurance, listed with your licence number.','Group policies through clubs and tournaments.','Players and events covered against injury and loss.','advertising','advertising',ARRAY[]::text[],'Campaign placements and measured clicks. GSN quotes and underwrites nothing.',true,80)
ON CONFLICT ("key") DO NOTHING;
