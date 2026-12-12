ALTER TABLE "billing_plans" DROP CONSTRAINT "billing_plans_audience_chk";--> statement-breakpoint
ALTER TABLE "billing_subscriptions" DROP CONSTRAINT "billing_subs_subject_chk";--> statement-breakpoint
ALTER TABLE "billing_plans" ADD CONSTRAINT "billing_plans_audience_chk" CHECK ("billing_plans"."audience" in ('player','club','brand','fan','organisation'));--> statement-breakpoint
ALTER TABLE "billing_subscriptions" ADD CONSTRAINT "billing_subs_subject_chk" CHECK ("billing_subscriptions"."subject_type" in ('user','club','brand','organisation'));--> statement-breakpoint
-- Tiers from the master prompt, as rows an administrator can change in /admin/billing. ZMW prices for Zambia only:
-- no other currency was given, so buyers elsewhere see "not sold in your country yet" until an admin adds one.
-- Player Pro keeps its existing price; changing it is an admin decision, not a migration.
INSERT INTO "billing_plans" ("code","audience","name","description","sort_order") VALUES
 ('player_standard','player','Player Standard','Make your channel yours: pin your best clip and link your social accounts.',0),
 ('fan_plus','fan','Fan Plus','Back the game you follow. A Plus supporter badge next to your name in the Fan Lounge.',1),
 ('fan_premium','fan','Fan Premium','A Premium supporter badge next to your name in the Fan Lounge.',2),
 ('fan_vip','fan','Fan VIP','A VIP supporter badge next to your name in the Fan Lounge.',3)
ON CONFLICT ("code") DO NOTHING;--> statement-breakpoint
INSERT INTO "billing_plan_features" ("plan_id","feature")
 SELECT p.id, f.feature FROM "billing_plans" p
 JOIN (VALUES ('player_standard','player.profile_plus'),('fan_plus','fan.badge_plus'),('fan_premium','fan.badge_premium'),('fan_vip','fan.badge_vip')) AS f(code, feature) ON f.code = p.code
ON CONFLICT DO NOTHING;--> statement-breakpoint
INSERT INTO "billing_prices" ("plan_id","interval","currency","country","amount_minor")
 SELECT p.id, v.interval, v.currency, v.country, v.amount FROM "billing_plans" p
 JOIN (VALUES ('player_standard','month','ZMW','ZM',3000),('fan_plus','month','ZMW','ZM',2000),('fan_premium','month','ZMW','ZM',5000),('fan_vip','month','ZMW','ZM',10000)) AS v(code, interval, currency, country, amount) ON v.code = p.code
 WHERE NOT EXISTS (SELECT 1 FROM "billing_prices" x WHERE x.plan_id = p.id);
