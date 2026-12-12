-- Clubs given premium by hand before payments existed keep it for 12 months, as a recorded gift.
INSERT INTO "billing_subscriptions" ("subject_type","subject_id","user_id","plan_id","status","complimentary","current_period_start","current_period_end")
SELECT 'club', c."id", c."owner_id", p."id", 'active', true, now(), now() + interval '12 months'
FROM "clubs" c CROSS JOIN "billing_plans" p
WHERE c."plan" = 'premium' AND p."code" = 'club_premium'
  AND NOT EXISTS (SELECT 1 FROM "billing_subscriptions" s WHERE s."subject_type" = 'club' AND s."subject_id" = c."id");
