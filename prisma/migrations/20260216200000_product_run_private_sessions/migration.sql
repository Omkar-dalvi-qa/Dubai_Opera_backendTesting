-- AlterTable
ALTER TABLE "product" ADD COLUMN "private_sessions" BOOLEAN NOT NULL DEFAULT false;

-- Backfill: existing PRIVATE_SESSION products should have private_sessions = true
UPDATE "product" SET "private_sessions" = true WHERE "product_type" = 'PRIVATE_SESSION';
