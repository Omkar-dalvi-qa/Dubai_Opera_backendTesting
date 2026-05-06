/*
  Warnings:

  - You are about to drop the column `date` on the `event_config` table. All the data in the column will be lost.
  - You are about to drop the column `end_time` on the `event_config` table. All the data in the column will be lost.
  - You are about to drop the column `start_time` on the `event_config` table. All the data in the column will be lost.
  - You are about to drop the column `date` on the `schedule` table. All the data in the column will be lost.
  - You are about to drop the column `end_time` on the `schedule` table. All the data in the column will be lost.
  - You are about to drop the column `start_time` on the `schedule` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "schedule_date_idx";

-- AlterTable
ALTER TABLE "event_config" DROP COLUMN "date",
DROP COLUMN "end_time",
DROP COLUMN "start_time",
ADD COLUMN     "end_datetime" TIMESTAMP(3),
ADD COLUMN     "start_datetime" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "schedule" DROP COLUMN "date",
DROP COLUMN "end_time",
DROP COLUMN "start_time",
ADD COLUMN     "end_datetime" TIMESTAMP(3),
ADD COLUMN     "start_datetime" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "schedule_start_datetime_end_datetime_idx" ON "schedule"("start_datetime", "end_datetime");

-- CreateIndex
CREATE INDEX "schedule_start_datetime_idx" ON "schedule"("start_datetime");

-- CreateIndex
CREATE INDEX "schedule_end_datetime_idx" ON "schedule"("end_datetime");
