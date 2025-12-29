/*
  Warnings:

  - Added the required column `business_unit_id` to the `price_card` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "price_card" ADD COLUMN     "business_unit_id" INTEGER NOT NULL;

-- AddForeignKey
ALTER TABLE "price_card" ADD CONSTRAINT "price_card_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
