/*
  Warnings:

  - You are about to drop the column `name` on the `bank_bin_ranges` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[customer_id]` on the table `emaar_pass_auth` will be added. If there are existing duplicate values, this will fail.
  - Made the column `customer_id` on table `emaar_pass_auth` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterEnum (idempotent: label may already exist if migration was partially applied or applied out-of-band)
DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = current_schema()
      AND t.typname = 'product_status'
      AND e.enumlabel = 'PRIVATE'
  ) THEN
    ALTER TYPE "product_status" ADD VALUE 'PRIVATE';
  END IF;
END
$migration$;

-- DropIndex (index may already be absent)
DROP INDEX IF EXISTS "bank_code_is_deleted_key";

-- AlterTable
ALTER TABLE "bank_bin_ranges" DROP COLUMN IF EXISTS "name";

-- AlterTable
ALTER TABLE "emaar_pass_auth" ALTER COLUMN "customer_id" SET NOT NULL;

-- AlterTable
ALTER TABLE "product" ADD COLUMN IF NOT EXISTS "draft_password" TEXT,
ADD COLUMN IF NOT EXISTS "voucher_id" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "emaar_pass_auth_customer_id_key" ON "emaar_pass_auth"("customer_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "emaar_pass_auth_customer_id_idx" ON "emaar_pass_auth"("customer_id");

-- AddForeignKey (constraint may already exist)
DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_class rel ON rel.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = rel.relnamespace
    WHERE n.nspname = current_schema()
      AND rel.relname = 'product'
      AND c.conname = 'product_voucher_id_fkey'
  ) THEN
    ALTER TABLE "product" ADD CONSTRAINT "product_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "voucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END
$migration$;
