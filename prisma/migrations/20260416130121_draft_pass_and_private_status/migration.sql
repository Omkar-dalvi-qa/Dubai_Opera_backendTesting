/*
  Warnings:

  - You are about to drop the column `name` on the `bank_bin_ranges` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[customer_id]` on the table `emaar_pass_auth` will be added. If there are existing duplicate values, this will fail.
  - Made the column `customer_id` on table `emaar_pass_auth` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterEnum
ALTER TYPE "product_status" ADD VALUE 'PRIVATE';

-- DropIndex
DROP INDEX "bank_code_is_deleted_key";

-- AlterTable
ALTER TABLE "bank_bin_ranges" DROP COLUMN "name";

-- AlterTable
ALTER TABLE "emaar_pass_auth" ALTER COLUMN "customer_id" SET NOT NULL;

-- AlterTable
ALTER TABLE "product" ADD COLUMN     "draft_password" TEXT,
ADD COLUMN     "voucher_id" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "emaar_pass_auth_customer_id_key" ON "emaar_pass_auth"("customer_id");

-- CreateIndex
CREATE INDEX "emaar_pass_auth_customer_id_idx" ON "emaar_pass_auth"("customer_id");

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "voucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;
