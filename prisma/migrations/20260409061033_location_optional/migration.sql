-- DropForeignKey
ALTER TABLE "screen" DROP CONSTRAINT "screen_location_id_fkey";

-- AlterTable
ALTER TABLE "screen" ALTER COLUMN "location_id" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "screen" ADD CONSTRAINT "screen_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE SET NULL ON UPDATE CASCADE;
