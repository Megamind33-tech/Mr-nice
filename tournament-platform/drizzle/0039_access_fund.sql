CREATE TABLE "access_fund_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"plan_id" uuid NOT NULL,
	"months" integer NOT NULL,
	"reason" text NOT NULL,
	"status" text DEFAULT 'requested' NOT NULL,
	"amount_minor" integer,
	"currency" text,
	"subscription_id" uuid,
	"decided_by" uuid,
	"decided_at" timestamp,
	"decision_note" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "access_fund_requests_status_chk" CHECK ("access_fund_requests"."status" in ('requested','approved','declined','withdrawn')),
	CONSTRAINT "access_fund_requests_months_chk" CHECK ("access_fund_requests"."months" between 1 and 6),
	CONSTRAINT "access_fund_requests_amount_chk" CHECK ("access_fund_requests"."amount_minor" is null or "access_fund_requests"."amount_minor" > 0)
);
--> statement-breakpoint
ALTER TABLE "billing_payments" DROP CONSTRAINT "billing_payments_purpose_chk";--> statement-breakpoint
ALTER TABLE "access_fund_requests" ADD CONSTRAINT "access_fund_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_fund_requests" ADD CONSTRAINT "access_fund_requests_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_fund_requests" ADD CONSTRAINT "access_fund_requests_plan_id_billing_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."billing_plans"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_fund_requests" ADD CONSTRAINT "access_fund_requests_subscription_id_billing_subscriptions_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "public"."billing_subscriptions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_fund_requests" ADD CONSTRAINT "access_fund_requests_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "access_fund_requests_user_idx" ON "access_fund_requests" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "access_fund_requests_status_idx" ON "access_fund_requests" USING btree ("status");--> statement-breakpoint
ALTER TABLE "billing_payments" ADD CONSTRAINT "billing_payments_purpose_chk" CHECK ("billing_payments"."purpose" in ('subscription','team_registration','tournament_registration','ticket','merchandise','equipment','sponsorship','donation','platform_service','marketplace','experience','access_fund'));