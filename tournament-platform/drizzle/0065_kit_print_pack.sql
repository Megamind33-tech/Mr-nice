ALTER TABLE "kit_orders" ADD COLUMN IF NOT EXISTS "print_pack_key" text;
--> statement-breakpoint
ALTER TABLE "kit_orders" ADD COLUMN IF NOT EXISTS "print_pack_bytes" integer;
--> statement-breakpoint
ALTER TABLE "kit_orders" ADD COLUMN IF NOT EXISTS "print_pack_at" timestamp;
