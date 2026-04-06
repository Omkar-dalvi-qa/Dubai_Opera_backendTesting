/*
  Warnings:

  - You are about to drop the `seat_layout` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "event_config" DROP CONSTRAINT "event_config_layout_id_fkey";

-- DropForeignKey
ALTER TABLE "seat_layout" DROP CONSTRAINT "seat_layout_business_unit_id_fkey";

-- DropForeignKey
ALTER TABLE "seat_layout" DROP CONSTRAINT "seat_layout_location_id_fkey";

-- DropForeignKey
ALTER TABLE "seat_layout" DROP CONSTRAINT "seat_layout_sub_location_id_fkey";

-- DropTable
DROP TABLE "seat_layout";

-- AddForeignKey
ALTER TABLE "event_config" ADD CONSTRAINT "event_config_layout_id_fkey" FOREIGN KEY ("layout_id") REFERENCES "screen_layout"("id") ON DELETE SET NULL ON UPDATE CASCADE;
