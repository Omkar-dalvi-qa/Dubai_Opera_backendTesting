/*
  Warnings:

  - You are about to drop the `schedule_sale_channel` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "schedule_sale_channel" DROP CONSTRAINT "schedule_sale_channel_sale_channel_id_fkey";

-- DropForeignKey
ALTER TABLE "schedule_sale_channel" DROP CONSTRAINT "schedule_sale_channel_schedule_id_fkey";

-- DropTable
DROP TABLE "schedule_sale_channel";
