ALTER TABLE "lounge_messages" DROP CONSTRAINT "lounge_messages_room_chk";--> statement-breakpoint
ALTER TABLE "lounge_messages" ADD CONSTRAINT "lounge_messages_room_chk" CHECK ("lounge_messages"."room" = 'gsn' or "lounge_messages"."room" ~ '^(club|live):[0-9a-f-]{36}$' or "lounge_messages"."room" in ('tier:plus','tier:premium','tier:vip'));--> statement-breakpoint
-- Paid lounges: each fan plan opens its own room and the rooms below it. Features are rows an admin can change.
INSERT INTO "billing_plan_features" ("plan_id","feature")
 SELECT p.id, f.feature FROM "billing_plans" p
 JOIN (VALUES ('fan_plus','fan.lounge_plus'),
              ('fan_premium','fan.lounge_plus'),('fan_premium','fan.lounge_premium'),
              ('fan_vip','fan.lounge_plus'),('fan_vip','fan.lounge_premium'),('fan_vip','fan.lounge_vip')) AS f(code, feature) ON f.code = p.code
ON CONFLICT DO NOTHING;--> statement-breakpoint
UPDATE "billing_plans" SET "description" = CASE "code"
  WHEN 'fan_plus' THEN 'Back the game you follow. A Plus supporter badge and the members-only Supporters Lounge.'
  WHEN 'fan_premium' THEN 'A Premium supporter badge, the Supporters Lounge and the smaller Premium Lounge.'
  WHEN 'fan_vip' THEN 'A VIP supporter badge and every members-only lounge, including the VIP Lounge.' END
 WHERE "code" IN ('fan_plus','fan_premium','fan_vip') AND "description" LIKE '%supporter badge next to your name in the Fan Lounge.';
