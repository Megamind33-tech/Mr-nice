-- Owner decision (2026-12-13): fans weigh more, 70% fans / 30% jury by default. Seed the first edition as a draft for the panel to edit. Additive.
ALTER TABLE "award_editions" ALTER COLUMN "jury_weight_bp" SET DEFAULT 3000;--> statement-breakpoint
INSERT INTO "award_editions" ("slug","name","intro","stage","jury_weight_bp")
SELECT 'gsn-awards-2027','GSN Awards 2027','The players, clubs, coaches, fans and moments of the year, from every level of the game. Chosen by fans, with a jury.','draft',3000
WHERE NOT EXISTS (SELECT 1 FROM "award_editions" WHERE "slug" = 'gsn-awards-2027');--> statement-breakpoint
INSERT INTO "award_categories" ("edition_id","slug","name","description","nominee_kind","position")
SELECT e.id, c.slug, c.name, c.description, c.kind, c.pos FROM "award_editions" e,
 (VALUES ('player-of-the-year','Player of the Year','The player who did most for their team this season.','player',0),
         ('womens-player-of-the-year','Women''s Player of the Year','The outstanding player in the women''s game.','player',1),
         ('young-player-of-the-year','Young Player of the Year','Under 21 at the start of the season.','player',2),
         ('club-of-the-year','Club of the Year','On and off the pitch: results, community and how it treats its people.','club',3),
         ('coach-of-the-year','Coach of the Year','The coach who got the most from their players.','person',4),
         ('fan-group-of-the-year','Fan Group of the Year','The supporters who kept their club going.','person',5),
         ('moment-of-the-year','Moment of the Year','The goal, save or scene everyone is still talking about.','moment',6)) AS c(slug,name,description,kind,pos)
WHERE e.slug = 'gsn-awards-2027'
ON CONFLICT DO NOTHING;
