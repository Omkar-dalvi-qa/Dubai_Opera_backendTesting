/*
  Warnings:

  - You are about to drop the column `course_time_slot_id` on the `course_schedule` table. All the data in the column will be lost.
  - Added the required column `time_slot_id` to the `course_schedule` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "course_schedule" DROP CONSTRAINT "course_schedule_course_time_slot_id_fkey";

-- AlterTable
ALTER TABLE "course_schedule" DROP COLUMN "course_time_slot_id",
ADD COLUMN     "time_slot_id" INTEGER NOT NULL;

-- AddForeignKey
ALTER TABLE "course_schedule" ADD CONSTRAINT "course_schedule_time_slot_id_fkey" FOREIGN KEY ("time_slot_id") REFERENCES "time_slot_range"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
