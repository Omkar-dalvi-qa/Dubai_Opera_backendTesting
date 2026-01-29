/*
  Warnings:

  - You are about to drop the column `time_slot_id` on the `course_instructor` table. All the data in the column will be lost.
  - You are about to drop the column `price` on the `course_schedule` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "course_instructor" DROP CONSTRAINT "course_instructor_time_slot_id_fkey";

-- AlterTable
ALTER TABLE "course_instructor" DROP COLUMN "time_slot_id";

-- AlterTable
ALTER TABLE "course_schedule" DROP COLUMN "price";
