CREATE TABLE "video_passes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"club_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"amount_minor" integer NOT NULL,
	"currency" text NOT NULL,
	"days" integer NOT NULL,
	"starts_at" timestamp,
	"ends_at" timestamp,
	"payment_id" uuid,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "video_passes_status_chk" CHECK ("video_passes"."status" in ('pending','paid','refunded')),
	CONSTRAINT "video_passes_amount_chk" CHECK ("video_passes"."amount_minor" > 0 and "video_passes"."days" > 0)
);
--> statement-breakpoint
ALTER TABLE "clubs" ADD COLUMN "video_pass_price_minor" integer;--> statement-breakpoint
ALTER TABLE "clubs" ADD COLUMN "video_pass_days" integer;--> statement-breakpoint
ALTER TABLE "video_passes" ADD CONSTRAINT "video_passes_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "video_passes" ADD CONSTRAINT "video_passes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "video_passes" ADD CONSTRAINT "video_passes_payment_id_billing_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."billing_payments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "video_passes_lookup_idx" ON "video_passes" USING btree ("club_id","user_id","status");