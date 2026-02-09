-- AlterEnum
ALTER TYPE "schedule_type" ADD VALUE 'BREAK';

-- DropForeignKey
ALTER TABLE "course_schedule" DROP CONSTRAINT "course_schedule_time_slot_id_fkey";

-- AlterTable
ALTER TABLE "course_schedule" ADD COLUMN     "end_time" TIMESTAMP(3),
ADD COLUMN     "start_time" TIMESTAMP(3),
ALTER COLUMN "time_slot_id" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "course_schedule" ADD CONSTRAINT "course_schedule_time_slot_id_fkey" FOREIGN KEY ("time_slot_id") REFERENCES "time_slot_range"("id") ON DELETE SET NULL ON UPDATE CASCADE;
