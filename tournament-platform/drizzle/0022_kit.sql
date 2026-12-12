CREATE TABLE "kit_designs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"club_id" uuid NOT NULL,
	"name" text NOT NULL,
	"pattern" text DEFAULT 'plain' NOT NULL,
	"primary_color" text NOT NULL,
	"secondary_color" text NOT NULL,
	"trim_color" text NOT NULL,
	"text_color" text NOT NULL,
	"collar" text DEFAULT 'crew' NOT NULL,
	"sponsor_text" text,
	"show_crest" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kit_order_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"status" text NOT NULL,
	"by" text NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kit_order_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"name" text,
	"number" integer,
	"size" text NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "kit_lines_qty_chk" CHECK ("kit_order_lines"."quantity" between 1 and 500),
	CONSTRAINT "kit_lines_number_chk" CHECK ("kit_order_lines"."number" is null or "kit_order_lines"."number" between 0 and 99)
);
--> statement-breakpoint
CREATE TABLE "kit_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"club_id" uuid NOT NULL,
	"design_id" uuid,
	"printer_id" uuid NOT NULL,
	"created_by" uuid,
	"status" text DEFAULT 'draft' NOT NULL,
	"design_snapshot" jsonb,
	"needed_by" date,
	"note" text,
	"quote_minor" integer,
	"currency" text DEFAULT 'ZMW' NOT NULL,
	"printer_note" text,
	"submitted_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "kit_orders_status_chk" CHECK ("kit_orders"."status" in ('draft','submitted','quoted','accepted','printing','ready','collected','cancelled','declined')),
	CONSTRAINT "kit_orders_quote_chk" CHECK ("kit_orders"."quote_minor" is null or "kit_orders"."quote_minor" > 0)
);
--> statement-breakpoint
CREATE TABLE "kit_printers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"city" text,
	"country" text DEFAULT 'ZM' NOT NULL,
	"email" text,
	"phone" text,
	"token" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "kit_printers_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "kit_designs" ADD CONSTRAINT "kit_designs_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kit_order_events" ADD CONSTRAINT "kit_order_events_order_id_kit_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."kit_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kit_order_lines" ADD CONSTRAINT "kit_order_lines_order_id_kit_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."kit_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kit_orders" ADD CONSTRAINT "kit_orders_club_id_clubs_id_fk" FOREIGN KEY ("club_id") REFERENCES "public"."clubs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kit_orders" ADD CONSTRAINT "kit_orders_design_id_kit_designs_id_fk" FOREIGN KEY ("design_id") REFERENCES "public"."kit_designs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kit_orders" ADD CONSTRAINT "kit_orders_printer_id_kit_printers_id_fk" FOREIGN KEY ("printer_id") REFERENCES "public"."kit_printers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kit_orders" ADD CONSTRAINT "kit_orders_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "kit_designs_club_idx" ON "kit_designs" USING btree ("club_id");--> statement-breakpoint
CREATE INDEX "kit_events_order_idx" ON "kit_order_events" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "kit_lines_order_idx" ON "kit_order_lines" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "kit_orders_club_idx" ON "kit_orders" USING btree ("club_id");--> statement-breakpoint
CREATE INDEX "kit_orders_printer_idx" ON "kit_orders" USING btree ("printer_id");