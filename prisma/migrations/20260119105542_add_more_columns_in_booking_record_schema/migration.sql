/*
  Warnings:

  - You are about to drop the column `grand_total` on the `booking_record` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "booking_record" DROP COLUMN "grand_total",
ADD COLUMN     "payment_notes" TEXT,
ADD COLUMN     "product_business_unit_id" INTEGER,
ADD COLUMN     "product_business_unit_name" TEXT,
ADD COLUMN     "product_location_id" INTEGER,
ADD COLUMN     "product_location_name" TEXT,
ADD COLUMN     "product_sub_location_id" INTEGER,
ADD COLUMN     "product_sub_location_name" TEXT;
