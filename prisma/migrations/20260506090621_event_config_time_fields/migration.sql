/*
  Warnings:

  - You are about to drop the column `time_slot_id` on the `event_config` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "event_config" DROP CONSTRAINT "event_config_time_slot_id_fkey";

-- DropIndex
DROP INDEX "event_config_time_slot_id_idx";

-- AlterTable
ALTER TABLE "event_config" DROP COLUMN "time_slot_id",
ADD COLUMN     "end_time" TIMESTAMP(3),
ADD COLUMN     "start_time" TIMESTAMP(3);
