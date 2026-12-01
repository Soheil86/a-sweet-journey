-- Rename instead of drop + add, so existing image data is kept
ALTER TABLE "Product" RENAME COLUMN "image" TO "images";
