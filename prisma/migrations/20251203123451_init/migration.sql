/*
  Warnings:

  - Changed the type of `time_slots` on the `schedule` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- AlterTable
ALTER TABLE "schedule" ALTER COLUMN "days_of_week" SET NOT NULL,
ALTER COLUMN "days_of_week" SET DATA TYPE TEXT,
DROP COLUMN "time_slots",
ADD COLUMN     "time_slots" INTEGER NOT NULL;
