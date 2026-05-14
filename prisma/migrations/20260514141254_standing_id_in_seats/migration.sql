/*
  Warnings:

  - You are about to drop the column `area_id` on the `seats` table. All the data in the column will be lost.
  - You are about to drop the column `area_name` on the `seats` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "reservation" ADD COLUMN     "event_pricing_id" INTEGER;

-- AlterTable
ALTER TABLE "seats" DROP COLUMN "area_id",
DROP COLUMN "area_name",
ADD COLUMN     "is_standing_section" BOOLEAN DEFAULT false,
ADD COLUMN     "standing_id" TEXT,
ADD COLUMN     "standing_name" TEXT;

-- AddForeignKey
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_event_pricing_id_fkey" FOREIGN KEY ("event_pricing_id") REFERENCES "event_pricing"("id") ON DELETE SET NULL ON UPDATE CASCADE;
