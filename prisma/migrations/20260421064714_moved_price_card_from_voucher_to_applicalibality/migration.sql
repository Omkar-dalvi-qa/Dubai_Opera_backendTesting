/*
  Warnings:

  - You are about to drop the column `price_card_id` on the `voucher` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "voucher" DROP CONSTRAINT "voucher_price_card_id_fkey";

-- AlterTable
ALTER TABLE "voucher" DROP COLUMN "price_card_id";

-- AlterTable
ALTER TABLE "voucher_applicability_scope" ADD COLUMN     "price_card_id" INTEGER;

-- AddForeignKey
ALTER TABLE "voucher_applicability_scope" ADD CONSTRAINT "voucher_applicability_scope_price_card_id_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE SET NULL ON UPDATE CASCADE;
