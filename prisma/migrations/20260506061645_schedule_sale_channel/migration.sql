/*
  Warnings:

  - You are about to drop the column `capacity` on the `event_config` table. All the data in the column will be lost.
  - You are about to drop the column `sale_channel_id` on the `schedule` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "schedule" DROP CONSTRAINT "schedule_sale_channel_id_fkey";

-- AlterTable
ALTER TABLE "event_config" DROP COLUMN "capacity",
ADD COLUMN     "det_performance_code" TEXT;

-- AlterTable
ALTER TABLE "schedule" DROP COLUMN "sale_channel_id",
ADD COLUMN     "det_performance_code" TEXT;

-- CreateTable
CREATE TABLE "schedule_sale_channel" (
    "id" SERIAL NOT NULL,
    "schedule_id" INTEGER NOT NULL,
    "sale_channel_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "schedule_sale_channel_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "schedule_sale_channel_schedule_id_idx" ON "schedule_sale_channel"("schedule_id");

-- CreateIndex
CREATE INDEX "schedule_sale_channel_sale_channel_id_idx" ON "schedule_sale_channel"("sale_channel_id");

-- AddForeignKey
ALTER TABLE "schedule_sale_channel" ADD CONSTRAINT "schedule_sale_channel_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_sale_channel" ADD CONSTRAINT "schedule_sale_channel_sale_channel_id_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
