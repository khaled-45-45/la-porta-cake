ALTER TABLE "product_variants" ALTER COLUMN "label_ar" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "product_variants" ALTER COLUMN "label_en" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "product_variants" ADD COLUMN "unit" text;--> statement-breakpoint
ALTER TABLE "product_variants" ADD CONSTRAINT "label_both_or_neither" CHECK (("product_variants"."label_ar" IS NULL) = ("product_variants"."label_en" IS NULL));--> statement-breakpoint
ALTER TABLE "product_variants" ADD CONSTRAINT "unit_needs_price" CHECK ("product_variants"."unit" IS NULL OR "product_variants"."price_fils" IS NOT NULL);--> statement-breakpoint
-- The contact page's map (decision 0015) joined the store settings: databases filled
-- before it get "no embedded map" (null), which shows the map link only.
UPDATE "store_settings" SET "data" = "data" || '{"mapEmbedUrl": null}'::jsonb WHERE NOT ("data" ? 'mapEmbedUrl');
