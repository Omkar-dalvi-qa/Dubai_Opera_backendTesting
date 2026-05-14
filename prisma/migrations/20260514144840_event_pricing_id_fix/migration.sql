/*
  Warnings:

  - You are about to drop the column `event_pricing_id` on the `reservation` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "reservation" DROP CONSTRAINT "reservation_event_pricing_id_fkey";

-- AlterTable
ALTER TABLE "reservation" DROP COLUMN "event_pricing_id";

-- AlterTable
ALTER TABLE "reservation_item" ADD COLUMN     "event_pricing_id" INTEGER;

-- AddForeignKey
ALTER TABLE "reservation_item" ADD CONSTRAINT "reservation_item_event_pricing_id_fkey" FOREIGN KEY ("event_pricing_id") REFERENCES "event_pricing"("id") ON DELETE SET NULL ON UPDATE CASCADE;
