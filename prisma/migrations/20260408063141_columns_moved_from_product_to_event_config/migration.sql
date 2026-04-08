/*
  Warnings:

  - You are about to drop the column `event_registration_end_date` on the `product` table. All the data in the column will be lost.
  - You are about to drop the column `event_registration_start_date` on the `product` table. All the data in the column will be lost.
  - You are about to drop the column `is_seat_booking_enabled` on the `product` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "event_config" ADD COLUMN     "is_seat_booking_enabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "registration_end_date" TIMESTAMP(3),
ADD COLUMN     "registration_start_date" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "product" DROP COLUMN "event_registration_end_date",
DROP COLUMN "event_registration_start_date",
DROP COLUMN "is_seat_booking_enabled";
