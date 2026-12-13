ALTER TABLE "billing_payments" DROP CONSTRAINT "billing_payments_purpose_chk";--> statement-breakpoint
ALTER TABLE "fee_rules" DROP CONSTRAINT "fee_rules_kind_chk";--> statement-breakpoint
ALTER TABLE "billing_payments" ADD CONSTRAINT "billing_payments_purpose_chk" CHECK ("billing_payments"."purpose" in ('subscription','team_registration','tournament_registration','ticket','merchandise','equipment','sponsorship','donation','platform_service','marketplace','experience','access_fund','media'));--> statement-breakpoint
ALTER TABLE "fee_rules" ADD CONSTRAINT "fee_rules_kind_chk" CHECK ("fee_rules"."kind" in ('sponsorship','equipment','services','tickets','advertising','experiences','media'));--> statement-breakpoint
-- Creators keep 90%: GSN takes 10% of fan support (less than half of what YouTube keeps from ads). Admins change it in /admin/payments.
INSERT INTO "fee_rules" ("kind", "basis_points") SELECT 'media', 1000 WHERE NOT EXISTS (SELECT 1 FROM "fee_rules" WHERE "kind" = 'media');
