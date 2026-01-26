/*
  Warnings:

  - You are about to drop the column `total_quantity` on the `booking_record` table. All the data in the column will be lost.
  - You are about to drop the column `total_tickets` on the `booking_record` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "booking_record" DROP COLUMN "total_quantity",
DROP COLUMN "total_tickets";
