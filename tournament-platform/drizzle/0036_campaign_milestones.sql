CREATE TABLE "campaign_milestones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL,
	"title" text NOT NULL,
	"target_cents" integer NOT NULL,
	"delivered_at" timestamp,
	"delivered_note" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_milestones_target_chk" CHECK ("campaign_milestones"."target_cents" > 0)
);
--> statement-breakpoint
CREATE TABLE "campaign_updates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"body" text NOT NULL,
	"amount_cents" integer,
	"receipt_key" text,
	"author_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_updates_kind_chk" CHECK ("campaign_updates"."kind" in ('update','spend')),
	CONSTRAINT "campaign_updates_amount_chk" CHECK (("campaign_updates"."kind" = 'spend') = ("campaign_updates"."amount_cents" is not null and "campaign_updates"."amount_cents" > 0))
);
--> statement-breakpoint
ALTER TABLE "campaigns" ADD COLUMN "category" text DEFAULT 'general' NOT NULL;--> statement-breakpoint
ALTER TABLE "campaign_milestones" ADD CONSTRAINT "campaign_milestones_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_updates" ADD CONSTRAINT "campaign_updates_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_updates" ADD CONSTRAINT "campaign_updates_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "campaign_milestones_campaign_idx" ON "campaign_milestones" USING btree ("campaign_id");--> statement-breakpoint
CREATE INDEX "campaign_updates_campaign_idx" ON "campaign_updates" USING btree ("campaign_id");--> statement-breakpoint
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_category_chk" CHECK ("campaigns"."category" in ('general','infrastructure','equipment','travel','development','medical'));