-- DropForeignKey
ALTER TABLE "schedule" DROP CONSTRAINT "schedule_time_slots_fkey";

-- AlterTable
ALTER TABLE "schedule" ADD COLUMN     "end_time" TIMESTAMP(3),
ADD COLUMN     "start_time" TIMESTAMP(3),
ALTER COLUMN "time_slots" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "schedule" ADD CONSTRAINT "schedule_time_slots_fkey" FOREIGN KEY ("time_slots") REFERENCES "product_time_slot"("id") ON DELETE SET NULL ON UPDATE CASCADE;
