/*
  Warnings:

  - Added the required column `schedule_id` to the `det_event` table without a default value. This is not possible if the table is not empty.
  - Added the required column `schedule_id` to the `det_event_category` table without a default value. This is not possible if the table is not empty.
  - Added the required column `schedule_id` to the `det_event_price_type` table without a default value. This is not possible if the table is not empty.
  - Added the required column `schedule_id` to the `det_event_section` table without a default value. This is not possible if the table is not empty.
  - Added the required column `schedule_id` to the `det_event_ticket_price` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "det_event" ADD COLUMN     "schedule_id" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "det_event_category" ADD COLUMN     "schedule_id" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "det_event_price_type" ADD COLUMN     "schedule_id" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "det_event_section" ADD COLUMN     "schedule_id" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "det_event_ticket_price" ADD COLUMN     "schedule_id" INTEGER NOT NULL;

-- CreateTable
CREATE TABLE "price_card_schedule_product_sale_channel_mapping" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "price_card_id" INTEGER NOT NULL,
    "schedule_id" INTEGER NOT NULL,
    "sale_channel_id" INTEGER,
    "name" TEXT,
    "code" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "price_card_schedule_product_sale_channel_mapping_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "price_card_schedule_product_sale_channel_mapping_price_card_idx" ON "price_card_schedule_product_sale_channel_mapping"("price_card_id");

-- CreateIndex
CREATE INDEX "price_card_schedule_product_sale_channel_mapping_schedule_i_idx" ON "price_card_schedule_product_sale_channel_mapping"("schedule_id");

-- CreateIndex
CREATE INDEX "price_card_schedule_product_sale_channel_mapping_product_id_idx" ON "price_card_schedule_product_sale_channel_mapping"("product_id");

-- CreateIndex
CREATE INDEX "price_card_schedule_product_sale_channel_mapping_sale_chann_idx" ON "price_card_schedule_product_sale_channel_mapping"("sale_channel_id");

-- CreateIndex
CREATE INDEX "det_event_product_id_idx" ON "det_event"("product_id");

-- CreateIndex
CREATE INDEX "det_event_schedule_id_idx" ON "det_event"("schedule_id");

-- AddForeignKey
ALTER TABLE "price_card_schedule_product_sale_channel_mapping" ADD CONSTRAINT "price_card_schedule_product_sale_channel_mapping_product_i_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_card_schedule_product_sale_channel_mapping" ADD CONSTRAINT "price_card_schedule_product_sale_channel_mapping_price_car_fkey" FOREIGN KEY ("price_card_id") REFERENCES "price_card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_card_schedule_product_sale_channel_mapping" ADD CONSTRAINT "price_card_schedule_product_sale_channel_mapping_schedule__fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_card_schedule_product_sale_channel_mapping" ADD CONSTRAINT "price_card_schedule_product_sale_channel_mapping_sale_chan_fkey" FOREIGN KEY ("sale_channel_id") REFERENCES "sale_channel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "det_event" ADD CONSTRAINT "det_event_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "det_event" ADD CONSTRAINT "det_event_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "det_event_category" ADD CONSTRAINT "det_event_category_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "det_event_section" ADD CONSTRAINT "det_event_section_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "det_event_price_type" ADD CONSTRAINT "det_event_price_type_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "det_event_ticket_price" ADD CONSTRAINT "det_event_ticket_price_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "schedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
