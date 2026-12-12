-- Launch plans and prices. Administrators change these in /admin/billing; nothing here is hardcoded in the app.
-- Amounts are minor units: ZMW 45.00 = 4500 ngwee. ZMW prices are set for Zambian purchasing power; USD is the
-- default for every other country.
INSERT INTO "billing_plans" ("code","audience","name","description","sort_order") VALUES
 ('player_pro','player','Player Pro','Grow your channel: fan and clip analytics, a pinned clip and social links on your channel, and a Featured spot when sponsors search for players.',1),
 ('club_premium','club','Club Premium','Your own web address for the club website, and a Featured spot when sponsors search for clubs.',1)
ON CONFLICT ("code") DO NOTHING;--> statement-breakpoint
INSERT INTO "billing_plan_features" ("plan_id","feature")
 SELECT p.id, f.feature FROM "billing_plans" p
 JOIN (VALUES ('player_pro','player.analytics'),('player_pro','player.profile_plus'),('player_pro','player.featured'),
              ('club_premium','club.custom_domain'),('club_premium','club.featured')) AS f(code, feature) ON f.code = p.code
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "billing_prices" ("plan_id","interval","currency","country","amount_minor")
 SELECT p.id, v.interval, v.currency, v.country, v.amount FROM "billing_plans" p
 JOIN (VALUES
   ('player_pro','month','ZMW','ZM',4500),('player_pro','quarter','ZMW','ZM',12000),('player_pro','year','ZMW','ZM',42000),
   ('player_pro','month','USD',NULL,300),('player_pro','quarter','USD',NULL,800),('player_pro','year','USD',NULL,2900),
   ('club_premium','month','ZMW','ZM',25000),('club_premium','year','ZMW','ZM',250000),
   ('club_premium','month','USD',NULL,1500),('club_premium','year','USD',NULL,15000)
 ) AS v(code, interval, currency, country, amount) ON v.code = p.code;
--> statement-breakpoint
CREATE SEQUENCE IF NOT EXISTS "billing_receipt_seq";
