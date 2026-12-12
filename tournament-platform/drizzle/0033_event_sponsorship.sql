ALTER TABLE "sponsorship_offers" DROP CONSTRAINT "sponsorship_offers_target_chk";--> statement-breakpoint
ALTER TABLE "sponsorship_packages" DROP CONSTRAINT "sponsorship_packages_owner_chk";--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD COLUMN "tournament_id" uuid;--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD COLUMN "competition_season_id" uuid;--> statement-breakpoint
ALTER TABLE "sponsorship_packages" ADD COLUMN "tournament_id" uuid;--> statement-breakpoint
ALTER TABLE "sponsorship_packages" ADD COLUMN "competition_season_id" uuid;--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD CONSTRAINT "sponsorship_offers_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD CONSTRAINT "sponsorship_offers_competition_season_id_competition_seasons_id_fk" FOREIGN KEY ("competition_season_id") REFERENCES "public"."competition_seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sponsorship_packages" ADD CONSTRAINT "sponsorship_packages_tournament_id_tournaments_id_fk" FOREIGN KEY ("tournament_id") REFERENCES "public"."tournaments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sponsorship_packages" ADD CONSTRAINT "sponsorship_packages_competition_season_id_competition_seasons_id_fk" FOREIGN KEY ("competition_season_id") REFERENCES "public"."competition_seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sponsorship_offers_tournament_idx" ON "sponsorship_offers" USING btree ("tournament_id");--> statement-breakpoint
CREATE INDEX "sponsorship_offers_cs_idx" ON "sponsorship_offers" USING btree ("competition_season_id");--> statement-breakpoint
CREATE INDEX "sponsorship_packages_tournament_idx" ON "sponsorship_packages" USING btree ("tournament_id");--> statement-breakpoint
CREATE INDEX "sponsorship_packages_cs_idx" ON "sponsorship_packages" USING btree ("competition_season_id");--> statement-breakpoint
ALTER TABLE "sponsorship_offers" ADD CONSTRAINT "sponsorship_offers_target_one_chk" CHECK (num_nonnulls("sponsorship_offers"."club_id", "sponsorship_offers"."player_id", "sponsorship_offers"."tournament_id", "sponsorship_offers"."competition_season_id") = 1);--> statement-breakpoint
ALTER TABLE "sponsorship_packages" ADD CONSTRAINT "sponsorship_packages_owner_one_chk" CHECK (num_nonnulls("sponsorship_packages"."club_id", "sponsorship_packages"."player_id", "sponsorship_packages"."tournament_id", "sponsorship_packages"."competition_season_id") = 1);