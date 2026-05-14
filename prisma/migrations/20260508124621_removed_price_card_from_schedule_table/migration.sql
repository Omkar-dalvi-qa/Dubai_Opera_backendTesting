/*
  Warnings:

  - You are about to drop the column `price_card_id` on the `schedule` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "schedule" DROP CONSTRAINT "schedule_price_card_id_fkey";

-- AlterTable
ALTER TABLE "schedule" DROP COLUMN "price_card_id";
