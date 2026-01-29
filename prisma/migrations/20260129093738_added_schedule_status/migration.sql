/*
  Warnings:

  - You are about to drop the column `is_booked` on the `course_schedule` table. All the data in the column will be lost.
  - Added the required column `schedule_Status` to the `course_schedule` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "schedule_Status" AS ENUM ('SCHEDULED', 'BOOKED', 'CANCELLED', 'UNAVAILABLE');

-- AlterTable
ALTER TABLE "course_schedule" DROP COLUMN "is_booked",
ADD COLUMN     "schedule_Status" "schedule_Status" NOT NULL;
