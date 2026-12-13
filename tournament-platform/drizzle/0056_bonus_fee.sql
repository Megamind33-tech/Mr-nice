-- GSN's fee on club-to-player bonuses: its own fee kind, so admins can change it like any other. Starts at 2%.
ALTER TABLE "fee_rules" DROP CONSTRAINT "fee_rules_kind_chk";--> statement-breakpoint
ALTER TABLE "fee_rules" ADD CONSTRAINT "fee_rules_kind_chk" CHECK ("fee_rules"."kind" in ('sponsorship','equipment','services','tickets','advertising','experiences','media','bonuses'));--> statement-breakpoint
INSERT INTO "fee_rules" ("kind", "basis_points") SELECT 'bonuses', 200 WHERE NOT EXISTS (SELECT 1 FROM "fee_rules" WHERE "kind" = 'bonuses');
