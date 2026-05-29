-- Migration: image optimisation thumbnails
-- Adds thumbnail_url columns to menu_items, products, and businesses.
-- These are populated by the image processing pipeline on new uploads
-- and optionally back-filled by the migrate-images script.

ALTER TABLE "menu_items"  ADD COLUMN IF NOT EXISTS "thumbnail_url" text;
ALTER TABLE "products"    ADD COLUMN IF NOT EXISTS "thumbnail_url" text;
ALTER TABLE "businesses"  ADD COLUMN IF NOT EXISTS "thumbnail_url" text;
