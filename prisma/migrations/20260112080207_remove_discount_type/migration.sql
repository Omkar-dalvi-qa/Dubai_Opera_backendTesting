/*
  Warnings:

  - You are about to drop the column `discount_code` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `discount_type` on the `booking_record` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "booking_record" DROP COLUMN "discount_code",
DROP COLUMN "discount_type";
