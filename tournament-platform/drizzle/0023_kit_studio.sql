ALTER TABLE "kit_designs" ADD COLUMN "engine" text DEFAULT 'classic' NOT NULL;--> statement-breakpoint
ALTER TABLE "kit_designs" ADD COLUMN "studio" jsonb;--> statement-breakpoint
ALTER TABLE "kit_designs" ADD COLUMN "garment" text;--> statement-breakpoint
ALTER TABLE "kit_designs" ADD COLUMN "preview_key" text;