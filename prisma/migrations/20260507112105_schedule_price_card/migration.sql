/*
  Warnings:

  - Added the required column `sale_channel_id` to the `schedule_price_card` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "schedule_price_card" ADD COLUMN     "is_default" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "sale_channel_id" INTEGER NOT NULL;

-- AddForeignKey
ALTER TABLE "schedule_price_card" ADD CONSTRAINT "schedule_price_card_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
